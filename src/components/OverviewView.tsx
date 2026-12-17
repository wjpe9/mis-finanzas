import React, { useMemo, useState } from 'react';
import { ArrowDownLeft, ArrowUpRight, BellRing, ChevronRight, Plus } from 'lucide-react';
import {
  CATEGORIES,
  CurrencyCode,
  EXPENSE_CATEGORIES,
  SOURCE_LABELS,
  TransactionRecord,
  TransactionSource,
} from '../types/finance';
import { computeSummary, filterTransactions, formatCurrency } from '../utils/financeLogic';
import { CategoryIcon } from './CategoryIcon';
import { QuickEntryBar } from './QuickEntryBar';

interface OverviewViewProps {
  transactions: TransactionRecord[];
  currency: CurrencyCode;
  monthlyGoal: number;
  onQuickAdd: (entry: {
    amount: number;
    type: 'expense' | 'income';
    category: keyof typeof CATEGORIES;
    note: string;
    occurredAt: string;
    source: TransactionSource;
  }) => Promise<void> | void;
  onOpenNewModal: () => void;
  onNavigate: (tab: 'overview' | 'transactions' | 'budgets' | 'notifications') => void;
}

export const OverviewView: React.FC<OverviewViewProps> = ({
  transactions,
  currency,
  monthlyGoal,
  onQuickAdd,
  onOpenNewModal,
  onNavigate,
}) => {
  const summary = useMemo(() => computeSummary(transactions), [transactions]);
  const recent = useMemo(
    () => filterTransactions(transactions, { type: 'all' }).slice(0, 5),
    [transactions],
  );
  const [hoveredDay, setHoveredDay] = useState<string | null>(null);

  const maxDayValue = useMemo(() => {
    const vals = summary.dailySeries.flatMap((d) => [d.expense, d.income]);
    return Math.max(100, ...vals);
  }, [summary.dailySeries]);

  const topCategories = useMemo(() => {
    return EXPENSE_CATEGORIES.map((cat) => ({
      cat,
      amount: summary.categoryExpenses[cat] ?? 0,
    }))
      .filter((item) => item.amount > 0)
      .sort((a, b) => b.amount - a.amount)
      .slice(0, 4);
  }, [summary.categoryExpenses]);

  const goalProgress =
    monthlyGoal > 0 ? Math.max(0, Math.min(100, Math.round((summary.monthNet / monthlyGoal) * 100))) : 0;

  return (
    <div className="space-y-6">
      {/* Primary KPI Grid */}
      <section aria-label="Resumen financiero del mes" className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-slate-900 text-white rounded-2xl p-5 sm:p-6 flex flex-col justify-between">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-slate-300">Saldo total disponible</span>
            <span className="text-xs font-mono text-teal-300">
              Meta ahorro: {goalProgress}%
            </span>
          </div>
          <p className="text-3xl sm:text-4xl font-bold font-mono tabular-nums tracking-tight mt-3">
            {formatCurrency(summary.totalBalance, currency)}
          </p>
          <div className="mt-4 pt-3 border-t border-slate-800 flex items-center justify-between text-xs text-slate-300">
            <span>Balance neto del mes</span>
            <span
              className={`font-mono font-semibold ${
                summary.monthNet >= 0 ? 'text-emerald-400' : 'text-rose-400'
              }`}
            >
              {summary.monthNet >= 0 ? '+' : ''}
              {formatCurrency(summary.monthNet, currency)}
            </span>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 flex flex-col justify-between">
          <div className="flex items-center justify-between gap-2">
            <span className="text-sm font-medium text-slate-600">Ingresos del mes</span>
            <span className="w-8 h-8 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center">
              <ArrowDownLeft className="w-4 h-4" aria-hidden="true" />
            </span>
          </div>
          <p className="text-2xl sm:text-3xl font-bold font-mono tabular-nums text-slate-900 mt-3">
            {formatCurrency(summary.monthIncome, currency)}
          </p>
          <p className="text-xs text-slate-500 mt-3">
            Tasa de ahorro actual:{' '}
            <span className="font-mono font-semibold text-emerald-700">{summary.savingsRate}%</span>
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 flex flex-col justify-between">
          <div className="flex items-center justify-between gap-2">
            <span className="text-sm font-medium text-slate-600">Gastos del mes</span>
            <span className="w-8 h-8 rounded-xl bg-rose-50 text-rose-700 flex items-center justify-center">
              <ArrowUpRight className="w-4 h-4" aria-hidden="true" />
            </span>
          </div>
          <p className="text-2xl sm:text-3xl font-bold font-mono tabular-nums text-slate-900 mt-3">
            {formatCurrency(summary.monthExpenses, currency)}
          </p>
          <button
            type="button"
            onClick={() => onNavigate('budgets')}
            className="mt-3 inline-flex items-center gap-1 text-xs font-medium text-teal-700 hover:text-teal-900 self-start"
          >
            <span>Revisar presupuestos</span>
            <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>
      </section>

      {/* Natural-language Quick Entry */}
      <QuickEntryBar currency={currency} onQuickAdd={onQuickAdd} />

      {/* Main 2-column analytics and recent ledger */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7 space-y-6">
          {/* 7-day chart */}
          <section
            aria-label="Actividad de los últimos 7 días"
            className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 mb-5">
              <div>
                <h2 className="text-base font-semibold text-slate-900">Flujo de últimos 7 días</h2>
                <p className="text-xs text-slate-500 mt-0.5">Comparativa diaria de ingresos y gastos</p>
              </div>
              <div className="flex items-center gap-4 text-xs text-slate-600">
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-xs bg-teal-700" aria-hidden="true" />
                  Ingresos
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-xs bg-rose-500" aria-hidden="true" />
                  Gastos
                </span>
              </div>
            </div>

            <div className="grid grid-cols-7 gap-2 sm:gap-3 h-44 items-end pt-4 border-b border-slate-100 pb-2">
              {summary.dailySeries.map((point) => {
                const expHeight = point.expense > 0 ? Math.max(8, Math.round((point.expense / maxDayValue) * 100)) : 0;
                const incHeight = point.income > 0 ? Math.max(8, Math.round((point.income / maxDayValue) * 100)) : 0;
                const isActive = hoveredDay === point.date;

                return (
                  <button
                    key={point.date}
                    type="button"
                    onMouseEnter={() => setHoveredDay(point.date)}
                    onMouseLeave={() => setHoveredDay(null)}
                    onFocus={() => setHoveredDay(point.date)}
                    onBlur={() => setHoveredDay(null)}
                    aria-label={`${point.label}: ingresos ${formatCurrency(point.income, currency)}, gastos ${formatCurrency(point.expense, currency)}`}
                    className={`group flex flex-col items-center justify-end h-full rounded-xl px-1 py-1 transition-colors ${
                      isActive ? 'bg-slate-50' : ''
                    }`}
                  >
                    <div className="w-full flex items-end justify-center gap-1 h-32">
                      <div
                        style={{ height: `${incHeight}%` }}
                        className={`w-2.5 sm:w-3.5 rounded-t-sm transition-all ${
                          incHeight > 0 ? 'bg-teal-700' : 'bg-slate-100 h-1'
                        }`}
                      />
                      <div
                        style={{ height: `${expHeight}%` }}
                        className={`w-2.5 sm:w-3.5 rounded-t-sm transition-all ${
                          expHeight > 0 ? 'bg-rose-500' : 'bg-slate-100 h-1'
                        }`}
                      />
                    </div>
                    <span className="mt-2 text-[11px] font-medium text-slate-600">{point.label}</span>
                  </button>
                );
              })}
            </div>

            <div className="mt-3 min-h-[20px] flex items-center justify-between text-xs text-slate-600">
              {hoveredDay ? (
                (() => {
                  const pt = summary.dailySeries.find((p) => p.date === hoveredDay);
                  if (!pt) return null;
                  return (
                    <span className="font-mono">
                      {pt.date}: +{formatCurrency(pt.income, currency)} / -{formatCurrency(pt.expense, currency)}
                    </span>
                  );
                })()
              ) : (
                <span>Pasa el cursor o toca un día para ver el detalle exacto.</span>
              )}
            </div>
          </section>

          {/* Recent Movements */}
          <section
            aria-label="Movimientos recientes"
            className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6"
          >
            <div className="flex items-center justify-between gap-4 mb-4">
              <h2 className="text-base font-semibold text-slate-900">Movimientos recientes</h2>
              <button
                type="button"
                onClick={() => onNavigate('transactions')}
                className="text-xs font-medium text-teal-700 hover:text-teal-900 whitespace-nowrap min-h-[36px] inline-flex items-center gap-1"
              >
                <span>Ver todos</span>
                <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>

            {recent.length === 0 ? (
              <div className="py-8 text-center">
                <p className="text-sm text-slate-600 mb-3">Aún no hay movimientos registrados.</p>
                <button
                  type="button"
                  onClick={onOpenNewModal}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-teal-700 text-white text-sm font-medium hover:bg-teal-800 min-h-[44px]"
                >
                  <Plus className="w-4 h-4" aria-hidden="true" />
                  Registrar primer movimiento
                </button>
              </div>
            ) : (
              <ul className="divide-y divide-slate-100">
                {recent.map((tx) => {
                  const cat = CATEGORIES[tx.category] ?? CATEGORIES.other;
                  return (
                    <li
                      key={tx.id}
                      className="py-3.5 first:pt-1 last:pb-1 flex items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <CategoryIcon category={tx.category} size="md" />
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-slate-900 truncate">{tx.note}</p>
                          <p className="text-xs text-slate-500 flex items-center gap-1.5 truncate mt-0.5">
                            <span>{cat.label}</span>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono">{tx.occurredAt}</span>
                            <span aria-hidden="true">·</span>
                            <span>{SOURCE_LABELS[tx.source]}</span>
                          </p>
                        </div>
                      </div>
                      <span
                        className={`text-sm font-mono font-semibold tabular-nums shrink-0 ${
                          tx.type === 'income' ? 'text-emerald-700' : 'text-slate-900'
                        }`}
                      >
                        {tx.type === 'income' ? '+' : '-'}
                        {formatCurrency(tx.amount, currency)}
                      </span>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </div>

        {/* Right column: Category breakdown + Notification quick-reply shortcut */}
        <div className="lg:col-span-5 space-y-6">
          <section
            aria-label="Gasto por categoría"
            className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6"
          >
            <h2 className="text-base font-semibold text-slate-900 mb-1">Distribución del gasto</h2>
            <p className="text-xs text-slate-500 mb-5">Principales categorías acumuladas este mes</p>

            {topCategories.length === 0 ? (
              <p className="text-sm text-slate-500 py-4">Sin gastos registrados en el mes actual.</p>
            ) : (
              <div className="space-y-4">
                {topCategories.map(({ cat, amount }) => {
                  const pct =
                    summary.monthExpenses > 0
                      ? Math.round((amount / summary.monthExpenses) * 100)
                      : 0;
                  const meta = CATEGORIES[cat];
                  return (
                    <div key={cat}>
                      <div className="flex items-center justify-between text-sm mb-1.5">
                        <span className="font-medium text-slate-800">{meta.label}</span>
                        <span className="font-mono tabular-nums text-slate-900">
                          {formatCurrency(amount, currency)}{' '}
                          <span className="text-slate-400 text-xs">({pct}%)</span>
                        </span>
                      </div>
                      <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
                        <div
                          className="h-full rounded-full transition-all"
                          style={{ width: `${pct}%`, backgroundColor: meta.barColor }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          <section
            aria-label="Acceso a registro desde notificaciones"
            className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6"
          >
            <div className="flex items-start gap-3">
              <span className="w-10 h-10 rounded-xl bg-teal-50 text-teal-700 flex items-center justify-center shrink-0">
                <BellRing className="w-5 h-5" aria-hidden="true" />
              </span>
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  Anota gastos sin abrir la app
                </h2>
                <p className="text-sm text-slate-600 mt-1 leading-relaxed">
                  Prueba el simulador de notificación Android con respuesta directa o activa notificaciones reales en tu navegador.
                </p>
                <button
                  type="button"
                  onClick={() => onNavigate('notifications')}
                  className="mt-4 inline-flex items-center gap-2 min-h-[44px] px-4 py-2 rounded-xl bg-slate-900 text-white text-sm font-medium hover:bg-slate-800 transition-colors"
                >
                  <span>Abrir centro de notificaciones</span>
                  <ChevronRight className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
};
