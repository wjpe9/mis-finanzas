import { useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, User } from 'firebase/auth';
import {
  BellRing,
  Cloud,
  CloudOff,
  LayoutDashboard,
  ListOrdered,
  LogIn,
  LogOut,
  MailCheck,
  PieChart,
  Plus,
  RefreshCw,
  UploadCloud,
} from 'lucide-react';
import { auth, mapAuthError, resendVerificationEmail, signOutUser } from './firebase';
import {
  createCloudTransaction,
  deleteCloudTransaction,
  ensureUserProfile,
  importLocalTransactionsToCloud,
  subscribeBudgets,
  subscribeTransactions,
  subscribeUserProfile,
  updateCloudPreferences,
  updateCloudTransaction,
  upsertCloudBudget,
} from './services/firestoreService';
import {
  createDefaultBudgets,
  createSeedTransactions,
  DEFAULT_PREFERENCES,
} from './data/seedData';
import {
  BudgetRecord,
  ExpenseCategory,
  TransactionCategory,
  TransactionRecord,
  TransactionSource,
  TransactionType,
  UserPreferences,
} from './types/finance';
import { useOnlineStatus } from './hooks/useOnlineStatus';
import { ErrorBoundary } from './components/ErrorBoundary';
import { OverviewView } from './components/OverviewView';
import { TransactionsView } from './components/TransactionsView';
import { BudgetsView } from './components/BudgetsView';
import { NotificationsView } from './components/NotificationsView';
import { TransactionModal } from './components/TransactionModal';
import { AuthModal } from './components/AuthModal';
import { PWAInstallButton } from './components/PWAInstallButton';

type ActiveTab = 'overview' | 'transactions' | 'budgets' | 'notifications';

const STORAGE_KEYS = {
  txs: 'boveda_txs_v1',
  budgets: 'boveda_budgets_v1',
  prefs: 'boveda_prefs_v1',
};

function readLocalJson<T>(key: string, fallback: () => T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback();
    return JSON.parse(raw) as T;
  } catch {
    return fallback();
  }
}

function FinanceApp() {
  const isOnline = useOnlineStatus();
  const [activeTab, setActiveTab] = useState<ActiveTab>('overview');

  // Firebase Auth state
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [emailVerified, setEmailVerified] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [authNotice, setAuthNotice] = useState<string | null>(null);
  const [authModalOpen, setAuthModalOpen] = useState(false);

  // Local-first demo state (used when signed out)
  const [localTxs, setLocalTxs] = useState<TransactionRecord[]>(() =>
    readLocalJson(STORAGE_KEYS.txs, createSeedTransactions),
  );
  const [localBudgets, setLocalBudgets] = useState<BudgetRecord[]>(() =>
    readLocalJson(STORAGE_KEYS.budgets, () => createDefaultBudgets('local-demo')),
  );
  const [localPrefs, setLocalPrefs] = useState<UserPreferences>(() =>
    readLocalJson(STORAGE_KEYS.prefs, () => DEFAULT_PREFERENCES),
  );

  // Cloud state (used when signed in and verified)
  const [cloudTxs, setCloudTxs] = useState<TransactionRecord[]>([]);
  const [cloudBudgets, setCloudBudgets] = useState<BudgetRecord[]>([]);
  const [cloudPrefs, setCloudPrefs] = useState<UserPreferences>(DEFAULT_PREFERENCES);
  const [cloudLoading, setCloudLoading] = useState(false);
  const [cloudError, setCloudError] = useState<Error | null>(null);
  const [importingLocal, setImportingLocal] = useState(false);

  // Modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [editingTx, setEditingTx] = useState<TransactionRecord | null>(null);

  // Throw Firestore errors cleanly to ErrorBoundary
  if (cloudError) {
    throw cloudError;
  }

  // Persist local demo state
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.txs, JSON.stringify(localTxs));
    } catch {
      // Ignore storage quota errors
    }
  }, [localTxs]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.budgets, JSON.stringify(localBudgets));
    } catch {
      // Ignore storage quota errors
    }
  }, [localBudgets]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.prefs, JSON.stringify(localPrefs));
    } catch {
      // Ignore storage quota errors
    }
  }, [localPrefs]);

  // Auth listener
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setEmailVerified(Boolean(nextUser?.emailVerified));
      setAuthNotice(null);
      setAuthReady(true);
    });
    return unsubscribe;
  }, []);

  // Firestore real-time subscriptions when authenticated AND email-verified
  const uid = user && emailVerified ? user.uid : null;
  useEffect(() => {
    if (!authReady || !uid) return;
    let active = true;
    setCloudLoading(true);

    void ensureUserProfile(uid).catch((err) => {
      if (active) setCloudError(err instanceof Error ? err : new Error(String(err)));
    });

    const unsubProfile = subscribeUserProfile(
      uid,
      (prefs) => {
        if (!active) return;
        setCloudPrefs(prefs);
      },
      (err) => {
        if (active) setCloudError(err);
      },
    );

    const unsubTxs = subscribeTransactions(
      uid,
      (rows) => {
        if (!active) return;
        setCloudTxs(rows);
        setCloudLoading(false);
      },
      (err) => {
        if (active) setCloudError(err);
      },
    );

    const unsubBudgets = subscribeBudgets(
      uid,
      (rows) => {
        if (!active) return;
        setCloudBudgets(rows);
      },
      (err) => {
        if (active) setCloudError(err);
      },
    );

    return () => {
      active = false;
      unsubProfile();
      unsubTxs();
      unsubBudgets();
    };
  }, [authReady, uid]);

  const isCloudMode = Boolean(uid);
  const needsVerification = Boolean(user && !emailVerified);
  const transactions = isCloudMode ? cloudTxs : localTxs;
  const budgets = isCloudMode ? cloudBudgets : localBudgets;
  const preferences = isCloudMode ? cloudPrefs : localPrefs;

  const handleOpenAuth = () => {
    setAuthError(null);
    setAuthModalOpen(true);
  };

  const handleRefreshVerification = async () => {
    if (!auth.currentUser) return;
    setAuthError(null);
    setAuthNotice(null);
    try {
      await auth.currentUser.reload();
      if (auth.currentUser.emailVerified) {
        setEmailVerified(true);
      } else {
        setAuthNotice('Tu correo aún aparece pendiente de verificación. Revisa tu bandeja o spam.');
      }
    } catch (err) {
      setAuthError(mapAuthError(err));
    }
  };

  const handleResendVerification = async () => {
    if (!auth.currentUser) return;
    setAuthError(null);
    try {
      await resendVerificationEmail(auth.currentUser);
      setAuthNotice('Correo de verificación reenviado. Revisa tu bandeja de entrada.');
    } catch (err) {
      setAuthError(mapAuthError(err));
    }
  };

  const handleSignOut = async () => {
    await signOutUser();
    setEmailVerified(false);
    setCloudTxs([]);
    setCloudBudgets([]);
    setAuthNotice(null);
  };

  const handleQuickAdd = async (entry: {
    amount: number;
    type: TransactionType;
    category: TransactionCategory;
    note: string;
    occurredAt: string;
    source: TransactionSource;
  }) => {
    if (uid) {
      await createCloudTransaction(uid, entry);
      return;
    }
    const localId = `loc_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    setLocalTxs((prev) => [
      {
        id: localId,
        ownerId: 'local-demo',
        amount: entry.amount,
        type: entry.type,
        category: entry.category,
        note: entry.note,
        source: entry.source,
        occurredAt: entry.occurredAt,
        createdAtMs: Date.now(),
      },
      ...prev,
    ]);
  };

  const handleSaveModal = async (payload: {
    id?: string;
    amount: number;
    type: TransactionType;
    category: TransactionCategory;
    note: string;
    occurredAt: string;
  }) => {
    if (uid) {
      if (payload.id) {
        await updateCloudTransaction(uid, payload.id, payload);
      } else {
        await createCloudTransaction(uid, { ...payload, source: 'manual' });
      }
      return;
    }

    if (payload.id) {
      setLocalTxs((prev) =>
        prev.map((tx) =>
          tx.id === payload.id
            ? {
                ...tx,
                amount: payload.amount,
                type: payload.type,
                category: payload.category,
                note: payload.note,
                occurredAt: payload.occurredAt,
              }
            : tx,
        ),
      );
    } else {
      const localId = `loc_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      setLocalTxs((prev) => [
        {
          id: localId,
          ownerId: 'local-demo',
          amount: payload.amount,
          type: payload.type,
          category: payload.category,
          note: payload.note,
          source: 'manual',
          occurredAt: payload.occurredAt,
          createdAtMs: Date.now(),
        },
        ...prev,
      ]);
    }
  };

  const handleDeleteTx = async (txId: string) => {
    if (uid) {
      await deleteCloudTransaction(uid, txId);
      return;
    }
    setLocalTxs((prev) => prev.filter((tx) => tx.id !== txId));
  };

  const handleSaveBudget = async (category: ExpenseCategory, limitAmount: number) => {
    if (uid) {
      await upsertCloudBudget(uid, category, limitAmount);
      return;
    }
    setLocalBudgets((prev) => {
      const exists = prev.some((b) => b.category === category);
      if (exists) {
        return prev.map((b) => (b.category === category ? { ...b, limitAmount } : b));
      }
      return [...prev, { category, ownerId: 'local-demo', limitAmount }];
    });
  };

  const handleUpdatePrefs = async (
    patch: Partial<Pick<UserPreferences, 'currency' | 'monthlyGoal' | 'reminderEnabled' | 'reminderTime'>>,
  ) => {
    if (uid) {
      await updateCloudPreferences(uid, patch);
      return;
    }
    setLocalPrefs((prev) => ({ ...prev, ...patch }));
  };

  const handleImportLocal = async () => {
    if (!uid || localTxs.length === 0) return;
    setImportingLocal(true);
    try {
      await importLocalTransactionsToCloud(uid, localTxs);
    } finally {
      setImportingLocal(false);
    }
  };

  const navItems: { id: ActiveTab; label: string; shortLabel: string; icon: typeof LayoutDashboard }[] =
    useMemo(
      () => [
        { id: 'overview', label: 'Resumen', shortLabel: 'Resumen', icon: LayoutDashboard },
        { id: 'transactions', label: 'Movimientos', shortLabel: 'Movs.', icon: ListOrdered },
        { id: 'budgets', label: 'Presupuestos', shortLabel: 'Límites', icon: PieChart },
        { id: 'notifications', label: 'Notificaciones', shortLabel: 'Notif.', icon: BellRing },
      ],
      [],
    );

  const pageTitles: Record<ActiveTab, string> = {
    overview: 'Resumen financiero',
    transactions: 'Historial de movimientos',
    budgets: 'Presupuestos mensuales',
    notifications: 'Notificaciones y sincronización',
  };

  const mobilePageTitles: Record<ActiveTab, string> = {
    overview: 'Bóveda',
    transactions: 'Movimientos',
    budgets: 'Presupuestos',
    notifications: 'Notificaciones',
  };

  return (
    <div className="min-h-screen bg-[#F7F8FA] text-slate-900 flex flex-col lg:flex-row">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:fixed lg:inset-y-0 bg-white border-r border-slate-200 px-4 py-6 justify-between">
        <div>
          <div className="px-3 mb-7 flex items-center gap-2.5">
            <img
              src={`${import.meta.env.BASE_URL}icon.svg`}
              alt="Bóveda"
              className="w-8 h-8 rounded-lg shrink-0"
              referrerPolicy="no-referrer"
            />
            <span className="font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap">
              Bóveda
            </span>
          </div>

          <nav aria-label="Navegación principal" className="space-y-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors min-h-[44px] whitespace-nowrap ${
                    active
                      ? 'bg-teal-50 text-teal-800'
                      : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        <div className="space-y-3 pt-4 border-t border-slate-100">
          <div className="px-2">
            <PWAInstallButton />
          </div>

          <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5 space-y-2.5">
            <div className="flex items-center gap-2 text-xs font-medium text-slate-800">
              {isCloudMode ? (
                <Cloud className="w-4 h-4 text-teal-700 shrink-0" aria-hidden="true" />
              ) : (
                <CloudOff className="w-4 h-4 text-slate-500 shrink-0" aria-hidden="true" />
              )}
              <span className="truncate">
                {user
                  ? user.displayName || user.email || 'Cuenta conectada'
                  : 'Modo demo local'}
              </span>
            </div>
            {user ? (
              <button
                type="button"
                onClick={() => void handleSignOut()}
                className="w-full min-h-[40px] inline-flex items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 transition-colors"
              >
                <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Cerrar sesión</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={handleOpenAuth}
                className="w-full min-h-[40px] inline-flex items-center justify-center gap-2 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-800 transition-colors"
              >
                <LogIn className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Iniciar sesión / Sync</span>
              </button>
            )}
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 lg:pl-64 flex flex-col min-h-screen">
        {/* Mobile Sticky Top Header (56px) */}
        <header className="sticky top-0 z-30 h-14 lg:h-16 bg-white/95 backdrop-blur-md border-b border-slate-200 px-4 sm:px-6 lg:px-10 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <img
              src={`${import.meta.env.BASE_URL}icon.svg`}
              alt="Bóveda"
              className="w-7 h-7 rounded-lg lg:hidden shrink-0"
              referrerPolicy="no-referrer"
            />
            <h1 className="text-base lg:text-xl font-semibold text-slate-900 truncate">
              <span className="lg:hidden">{mobilePageTitles[activeTab]}</span>
              <span className="hidden lg:inline">{pageTitles[activeTab]}</span>
            </h1>
          </div>

          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <div className="lg:hidden">
              {user ? (
                <button
                  type="button"
                  onClick={() => void handleSignOut()}
                  aria-label="Cerrar sesión de la nube"
                  className="min-h-[44px] px-3 rounded-xl border border-slate-200 text-xs font-medium text-slate-700 inline-flex items-center gap-1.5"
                >
                  <Cloud className="w-3.5 h-3.5 text-teal-700" aria-hidden="true" />
                  <span>Salir</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleOpenAuth}
                  aria-label="Iniciar sesión o sincronizar"
                  className="min-h-[44px] px-3 rounded-xl border border-slate-200 text-xs font-medium text-slate-700 inline-flex items-center gap-1.5"
                >
                  <LogIn className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Entrar</span>
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={() => {
                setEditingTx(null);
                setModalOpen(true);
              }}
              className="min-h-[40px] sm:min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl bg-teal-700 px-3.5 sm:px-4 py-2 text-xs sm:text-sm font-medium text-white hover:bg-teal-800 transition-colors whitespace-nowrap shrink-0"
            >
              <Plus className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span className="hidden sm:inline">Nuevo movimiento</span>
              <span className="sm:hidden">Nuevo</span>
            </button>
          </div>
        </header>

        <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-10 py-6 pb-24 lg:pb-10 space-y-5">
          {needsVerification && (
            <div
              role="status"
              className="rounded-2xl bg-amber-50 border border-amber-200 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            >
              <div className="flex items-start gap-3">
                <MailCheck className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" aria-hidden="true" />
                <div>
                  <p className="text-sm font-semibold text-amber-950">
                    Verifica tu correo ({user?.email}) para activar la nube
                  </p>
                  <p className="text-xs text-amber-800 mt-0.5">
                    {authNotice ?? 'Te enviamos un enlace de verificación. Mientras tanto, tus cambios siguen guardándose en modo local.'}
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => void handleResendVerification()}
                  className="min-h-[40px] px-3 py-1.5 rounded-xl border border-amber-300 bg-white text-xs font-medium text-amber-900 hover:bg-amber-100"
                >
                  Reenviar correo
                </button>
                <button
                  type="button"
                  onClick={() => void handleRefreshVerification()}
                  className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-amber-700 text-xs font-medium text-white hover:bg-amber-800"
                >
                  <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Ya verifiqué</span>
                </button>
              </div>
            </div>
          )}

          {authError && (
            <div
              role="alert"
              className="rounded-xl bg-rose-50 border border-rose-200 px-4 py-3 text-sm text-rose-800 flex items-center justify-between gap-3"
            >
              <span>{authError}</span>
              <button
                type="button"
                onClick={() => setAuthError(null)}
                className="text-xs font-semibold underline"
              >
                Ocultar
              </button>
            </div>
          )}

          {isCloudMode && !cloudLoading && cloudTxs.length === 0 && localTxs.length > 0 && (
            <div className="rounded-2xl bg-white border border-slate-200 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <p className="text-sm font-semibold text-slate-900">
                  Tu cuenta en la nube está vacía
                </p>
                <p className="text-xs text-slate-600 mt-0.5">
                  ¿Deseas subir tus {localTxs.length} movimientos locales de ejemplo a Firestore?
                </p>
              </div>
              <button
                type="button"
                disabled={importingLocal}
                onClick={() => void handleImportLocal()}
                className="min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl bg-teal-700 px-4 py-2 text-sm font-medium text-white hover:bg-teal-800 disabled:opacity-60 whitespace-nowrap shrink-0"
              >
                <UploadCloud className="w-4 h-4" aria-hidden="true" />
                <span>{importingLocal ? 'Subiendo...' : 'Subir movimientos locales'}</span>
              </button>
            </div>
          )}

          {isCloudMode && cloudLoading ? (
            <div className="space-y-4" aria-label="Cargando datos de la nube">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="h-36 rounded-2xl bg-slate-200/70 animate-pulse" />
                <div className="h-36 rounded-2xl bg-slate-200/70 animate-pulse" />
                <div className="h-36 rounded-2xl bg-slate-200/70 animate-pulse" />
              </div>
              <div className="h-64 rounded-2xl bg-slate-200/70 animate-pulse" />
            </div>
          ) : (
            <>
              {activeTab === 'overview' && (
                <OverviewView
                  transactions={transactions}
                  currency={preferences.currency}
                  monthlyGoal={preferences.monthlyGoal}
                  onQuickAdd={handleQuickAdd}
                  onOpenNewModal={() => {
                    setEditingTx(null);
                    setModalOpen(true);
                  }}
                  onNavigate={setActiveTab}
                />
              )}

              {activeTab === 'transactions' && (
                <TransactionsView
                  transactions={transactions}
                  currency={preferences.currency}
                  onEdit={(tx) => {
                    setEditingTx(tx);
                    setModalOpen(true);
                  }}
                  onDelete={(id) => void handleDeleteTx(id)}
                  onOpenNew={() => {
                    setEditingTx(null);
                    setModalOpen(true);
                  }}
                />
              )}

              {activeTab === 'budgets' && (
                <BudgetsView
                  budgets={budgets}
                  transactions={transactions}
                  currency={preferences.currency}
                  onSaveBudget={handleSaveBudget}
                />
              )}

              {activeTab === 'notifications' && (
                <NotificationsView
                  preferences={preferences}
                  onUpdatePreferences={handleUpdatePrefs}
                  onNotificationQuickAdd={handleQuickAdd}
                />
              )}
            </>
          )}
        </main>
      </div>

      {/* Mobile Fixed Bottom Tab Bar (64px) */}
      <nav
        aria-label="Navegación inferior móvil"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-40 h-16 bg-white/95 backdrop-blur-md border-t border-slate-200 grid grid-cols-4 items-center"
      >
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveTab(item.id)}
              className={`h-full flex flex-col items-center justify-center gap-0.5 transition-colors ${
                active ? 'text-teal-700' : 'text-slate-500 hover:text-slate-900'
              }`}
            >
              <Icon className="w-5 h-5" aria-hidden="true" />
              <span className="text-[11px] font-medium tracking-tight">{item.shortLabel}</span>
            </button>
          );
        })}
      </nav>

      {/* Offline Connectivity Banner */}
      {!isOnline && (
        <div
          role="status"
          className="fixed bottom-20 lg:bottom-5 left-4 z-50 rounded-xl bg-amber-600 px-3.5 py-2 text-xs font-medium text-white shadow-md"
        >
          Sin conexión — Usando datos en caché
        </div>
      )}

      {/* Add / Edit Transaction Modal */}
      <TransactionModal
        isOpen={modalOpen}
        currency={preferences.currency}
        editingTx={editingTx}
        onClose={() => {
          setModalOpen(false);
          setEditingTx(null);
        }}
        onSave={handleSaveModal}
      />

      {/* Email/Password & Google Auth Modal */}
      <AuthModal
        isOpen={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
      />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <FinanceApp />
    </ErrorBoundary>
  );
}
