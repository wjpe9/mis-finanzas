import React, { useState } from 'react';
import { Bell, BellRing, Check, Send, Smartphone } from 'lucide-react';
import {
  CATEGORIES,
  CURRENCIES,
  CurrencyCode,
  TransactionSource,
  UserPreferences,
} from '../types/finance';
import { formatCurrency, parseQuickEntry } from '../utils/financeLogic';
import { PWAInstallButton } from './PWAInstallButton';

interface NotificationsViewProps {
  preferences: UserPreferences;
  onUpdatePreferences: (
    patch: Partial<Pick<UserPreferences, 'currency' | 'monthlyGoal' | 'reminderEnabled' | 'reminderTime'>>,
  ) => Promise<void> | void;
  onNotificationQuickAdd: (entry: {
    amount: number;
    type: 'expense' | 'income';
    category: keyof typeof CATEGORIES;
    note: string;
    occurredAt: string;
    source: TransactionSource;
  }) => Promise<void> | void;
}

export const NotificationsView: React.FC<NotificationsViewProps> = ({
  preferences,
  onUpdatePreferences,
  onNotificationQuickAdd,
}) => {
  const [replyText, setReplyText] = useState('');
  const [replyFeedback, setReplyFeedback] = useState<{ ok: boolean; message: string } | null>(null);
  const [browserPerm, setBrowserPerm] = useState<NotificationPermission | 'unsupported'>(() => {
    if (typeof window === 'undefined' || !('Notification' in window)) return 'unsupported';
    return Notification.permission;
  });
  const [notifStatusMsg, setNotifStatusMsg] = useState<string | null>(null);

  const handleNotificationSend = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = parseQuickEntry(replyText);
    if (!parsed.ok) {
      setReplyFeedback({ ok: false, message: parsed.error });
      return;
    }

    await onNotificationQuickAdd({
      ...parsed.value,
      source: 'notification',
    });

    setReplyFeedback({
      ok: true,
      message: `Registrado desde notificación: ${parsed.value.note} (${
        parsed.value.type === 'income' ? '+' : '-'
      }${formatCurrency(parsed.value.amount, preferences.currency)})`,
    });
    setReplyText('');
  };

  const handleTriggerRealNotification = async () => {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      setBrowserPerm('unsupported');
      setNotifStatusMsg('Este navegador no soporta la API de notificaciones del sistema.');
      return;
    }

    let permission = Notification.permission;
    if (permission === 'default') {
      permission = await Notification.requestPermission();
      setBrowserPerm(permission);
    }

    if (permission !== 'granted') {
      setNotifStatusMsg('Permiso denegado. Habilita las notificaciones en la configuración del navegador.');
      return;
    }

    const title = 'Bóveda · Recordatorio de gastos';
    const body = '¿Realizaste algún gasto hoy? Toca para registrar rápido.';
    const iconUrl = `${import.meta.env.BASE_URL}pwa-192x192.png`;
    try {
      if ('serviceWorker' in navigator) {
        const reg = await navigator.serviceWorker.getRegistration();
        if (reg) {
          await reg.showNotification(title, {
            body,
            icon: iconUrl,
            badge: iconUrl,
            tag: 'boveda-reminder',
          });
          setNotifStatusMsg('Notificación enviada mediante el Service Worker.');
          return;
        }
      }
      new Notification(title, { body, icon: iconUrl });
      setNotifStatusMsg('Notificación enviada al sistema.');
    } catch {
      setNotifStatusMsg('No se pudo mostrar la notificación nativa en este contexto.');
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Left: Interactive Android Notification Quick-Reply Simulator */}
      <section
        aria-label="Simulador interactivo de notificación Android"
        className="lg:col-span-7 bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-5"
      >
        <div>
          <h2 className="text-base font-semibold text-slate-900">
            Simulador de respuesta rápida en notificación
          </h2>
          <p className="text-sm text-slate-600 mt-1 leading-relaxed">
            Así funciona el registro directo con <span className="font-mono text-xs bg-slate-100 px-1.5 py-0.5 rounded">RemoteInput</span> en Android: escribes el gasto en la notificación sin abrir la app y se guarda al instante.
          </p>
        </div>

        {/* Android Notification Shade Card Preview */}
        <div className="rounded-2xl bg-slate-900 text-white p-4 sm:p-5 space-y-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <div className="flex items-center gap-2">
              <span className="w-5 h-5 rounded-md bg-teal-600 flex items-center justify-center text-white font-bold text-[10px]">
                B
              </span>
              <span className="font-medium text-slate-200">Bóveda Finanzas</span>
              <span aria-hidden="true">·</span>
              <span>ahora</span>
            </div>
            <BellRing className="w-4 h-4 text-teal-400" aria-hidden="true" />
          </div>

          <div>
            <p className="text-sm font-semibold text-white">Registro rápido del día</p>
            <p className="text-xs text-slate-300 mt-0.5">
              Escribe un monto y concepto (ej. &quot;14.50 taxi&quot; o &quot;+200 reembolso&quot;) para anotarlo sin abrir la app.
            </p>
          </div>

          <form onSubmit={handleNotificationSend} className="flex items-center gap-2">
            <label htmlFor="notif-remote-input" className="sr-only">
              Responder desde notificación
            </label>
            <input
              id="notif-remote-input"
              type="text"
              value={replyText}
              onChange={(e) => {
                setReplyText(e.target.value);
                if (replyFeedback) setReplyFeedback(null);
              }}
              placeholder='Responder: ej. "22.50 taxi aeropuerto"'
              className="flex-1 min-h-[44px] rounded-xl bg-slate-800 border border-slate-700 px-3.5 py-2 text-sm text-white placeholder:text-slate-400 focus:border-teal-400 focus:outline-none"
            />
            <button
              type="submit"
              aria-label="Enviar movimiento desde notificación"
              className="min-h-[44px] min-w-[44px] px-4 rounded-xl bg-teal-600 hover:bg-teal-500 text-white inline-flex items-center justify-center gap-1.5 text-sm font-medium transition-colors shrink-0"
            >
              <Send className="w-4 h-4" aria-hidden="true" />
              <span className="hidden sm:inline">Enviar</span>
            </button>
          </form>

          {replyFeedback && (
            <p
              role="status"
              className={`text-xs flex items-center gap-1.5 ${
                replyFeedback.ok ? 'text-emerald-300' : 'text-rose-300'
              }`}
            >
              {replyFeedback.ok && <Check className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />}
              <span>{replyFeedback.message}</span>
            </p>
          )}
        </div>

        {/* Real Browser Notification API */}
        <div className="pt-2 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <p className="text-sm font-medium text-slate-900">Probar notificación real del dispositivo</p>
            <p className="text-xs text-slate-500 mt-0.5">
              Estado de permiso:{' '}
              <span className="font-mono text-slate-700">
                {browserPerm === 'granted'
                  ? 'Concedido'
                  : browserPerm === 'denied'
                    ? 'Denegado'
                    : browserPerm === 'unsupported'
                      ? 'No soportado'
                      : 'Pendiente'}
              </span>
            </p>
          </div>
          <button
            type="button"
            onClick={() => void handleTriggerRealNotification()}
            className="min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl border border-slate-200 bg-white text-sm font-medium text-slate-800 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
          >
            <Bell className="w-4 h-4 text-teal-700" aria-hidden="true" />
            <span>Enviar notificación de prueba</span>
          </button>
        </div>

        {notifStatusMsg && (
          <p className="text-xs text-slate-600 bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5">
            {notifStatusMsg}
          </p>
        )}
      </section>

      {/* Right: Preferences + PWA / Android APK roadmap */}
      <div className="lg:col-span-5 space-y-6">
        <section
          aria-label="Preferencias de recordatorios y moneda"
          className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-4"
        >
          <h2 className="text-base font-semibold text-slate-900">Preferencias y recordatorio</h2>

          <div>
            <label htmlFor="pref-currency" className="block text-sm font-medium text-slate-700 mb-1.5">
              Moneda principal
            </label>
            <select
              id="pref-currency"
              value={preferences.currency}
              onChange={(e) =>
                void onUpdatePreferences({ currency: e.target.value as CurrencyCode })
              }
              className="w-full min-h-[44px] rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm text-slate-900 focus:bg-white focus:border-teal-700 focus:outline-none"
            >
              {CURRENCIES.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.label}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="pref-goal" className="block text-sm font-medium text-slate-700 mb-1.5">
                Meta ahorro mensual
              </label>
              <input
                id="pref-goal"
                type="number"
                min="0"
                step="50"
                value={preferences.monthlyGoal}
                onChange={(e) => {
                  const val = Number.parseFloat(e.target.value);
                  if (Number.isFinite(val) && val >= 0) {
                    void onUpdatePreferences({ monthlyGoal: val });
                  }
                }}
                className="w-full min-h-[44px] rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm font-mono text-slate-900 focus:bg-white focus:border-teal-700 focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="pref-time" className="block text-sm font-medium text-slate-700 mb-1.5">
                Hora recordatorio
              </label>
              <input
                id="pref-time"
                type="time"
                value={preferences.reminderTime}
                onChange={(e) => {
                  if (e.target.value) {
                    void onUpdatePreferences({ reminderTime: e.target.value });
                  }
                }}
                className="w-full min-h-[44px] rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm font-mono text-slate-900 focus:bg-white focus:border-teal-700 focus:outline-none"
              />
            </div>
          </div>

          <div className="flex items-center justify-between pt-1">
            <div>
              <p className="text-sm font-medium text-slate-900">Recordatorio diario activo</p>
              <p className="text-xs text-slate-500">Para anotar gastos pendientes del día</p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={preferences.reminderEnabled}
              aria-label="Activar recordatorio diario"
              onClick={() =>
                void onUpdatePreferences({ reminderEnabled: !preferences.reminderEnabled })
              }
              className={`relative inline-flex h-7 w-12 items-center rounded-full transition-colors ${
                preferences.reminderEnabled ? 'bg-teal-700' : 'bg-slate-300'
              }`}
            >
              <span
                className={`inline-block h-5 w-5 transform rounded-full bg-white transition-transform ${
                  preferences.reminderEnabled ? 'translate-x-6' : 'translate-x-1'
                }`}
              />
            </button>
          </div>
        </section>

        <section
          aria-label="Instalar en Android o compilar APK"
          className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-3"
        >
          <div className="flex items-center gap-2 text-slate-900">
            <Smartphone className="w-4 h-4 text-teal-700" aria-hidden="true" />
            <h2 className="text-base font-semibold">Usar en tu teléfono</h2>
          </div>
          <p className="text-xs text-slate-600 leading-relaxed">
            Puedes instalar este prototipo hoy mismo como PWA desde Chrome en Android (sin Play Store), y cuando quieras pasarlo a APK nativo, solo replicas estas pantallas en Jetpack Compose + Firebase Firestore + <span className="font-mono">RemoteInput</span>.
          </p>
          <div className="pt-1">
            <PWAInstallButton />
          </div>
        </section>
      </div>
    </div>
  );
};
