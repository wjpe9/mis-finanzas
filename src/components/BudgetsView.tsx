import React, { useMemo, useState } from 'react';
import { AlertCircle, CheckCircle2, Pencil } from 'lucide-react';
import {
  BudgetRecord,
  CATEGORIES,
  CurrencyCode,
  EXPENSE_CATEGORIES,
  ExpenseCategory,
  MAX_AMOUNT,
  TransactionRecord,
} from '../types/finance';
import { computeBudgetProgress, formatCurrency } from '../utils/financeLogic';
import { CategoryIcon } from './CategoryIcon';

interface BudgetsViewProps {
  budgets: BudgetRecord[];
  transactions: TransactionRecord[];
  currency: CurrencyCode;
  onSaveBudget: (category: ExpenseCategory, limitAmount: number) => Promise<void> | void;
}

export const BudgetsView: React.FC<BudgetsViewProps> = ({
  budgets,
  transactions,
  currency,
  onSaveBudget,
}) => {
  const [editingCat, setEditingCat] = useState<ExpenseCategory | null>(null);
  const [limitInput, setLimitInput] = useState('');
  const [error, setError] = useState<string | null>(null);

  const normalizedBudgets = useMemo(() => {
    const map = new Map(budgets.map((b) => [b.category, b]));
    return EXPENSE_CATEGORIES.map(
      (cat) => map.get(cat) ?? { category: cat, ownerId: 'local-demo', limitAmount: 150 },
    );
  }, [budgets]);

  const progressItems = useMemo(
    () => computeBudgetProgress(normalizedBudgets, transactions),
    [normalizedBudgets, transactions],
  );

  const totals = useMemo(() => {
    const totalLimit = progressItems.reduce((acc, item) => acc + item.limitAmount, 0);
    const totalSpent = progressItems.reduce((acc, item) => acc + item.spent, 0);
    return { totalLimit, totalSpent };
  }, [progressItems]);

  const startEditing = (cat: ExpenseCategory, currentLimit: number) => {
    setEditingCat(cat);
    setLimitInput(String(currentLimit));
    setError(null);
  };

  const handleSave = async (cat: ExpenseCategory) => {
    const val = Number.parseFloat(limitInput);
    if (!Number.isFinite(val) || val <= 0 || val > MAX_AMOUNT) {
      setError('Ingresa un límite mayor a 0.');
      return;
    }
    await onSaveBudget(cat, Math.round(val * 100) / 100);
    setEditingCat(null);
    setError(null);
  };

  return (
    <div className="space-y-6">
      <section
        aria-label="Resumen de presupuestos mensuales"
        className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
      >
        <div>
          <h2 className="text-base font-semibold text-slate-900">Presupuesto mensual total</h2>
          <p className="text-xs text-slate-500 mt-1">
            Controla tus límites por categoría; recibirás alertas cuando superes el 80%.
          </p>
        </div>
        <div className="text-left sm:text-right font-mono tabular-nums">
          <p className="text-2xl font-bold text-slate-900">
            {formatCurrency(totals.totalSpent, currency)}{' '}
            <span className="text-sm font-normal text-slate-500">
              / {formatCurrency(totals.totalLimit, currency)}
            </span>
          </p>
        </div>
      </section>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {progressItems.map((item) => {
          const meta = CATEGORIES[item.category];
          const isEditing = editingCat === item.category;
          const barWidth = Math.min(100, item.percent);

          const statusTone =
            item.status === 'exceeded'
              ? 'text-rose-700'
              : item.status === 'warning'
                ? 'text-amber-700'
                : 'text-emerald-700';

          const barColor =
            item.status === 'exceeded'
              ? 'bg-rose-600'
              : item.status === 'warning'
                ? 'bg-amber-500'
                : 'bg-teal-700';

          return (
            <section
              key={item.category}
              aria-label={`Presupuesto de ${meta.label}`}
              className="bg-white border border-slate-200 rounded-2xl p-5 flex flex-col justify-between gap-4"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <CategoryIcon category={item.category} size="md" />
                  <div>
                    <h3 className="text-sm font-semibold text-slate-900">{meta.label}</h3>
                    <p className={`text-xs font-medium inline-flex items-center gap-1 mt-0.5 ${statusTone}`}>
                      {item.status === 'normal' ? (
                        <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                      ) : (
                        <AlertCircle className="w-3.5 h-3.5" aria-hidden="true" />
                      )}
                      <span>{item.statusLabel}</span>
                    </p>
                  </div>
                </div>

                {!isEditing && (
                  <button
                    type="button"
                    onClick={() => startEditing(item.category, item.limitAmount)}
                    aria-label={`Editar límite de ${meta.label}`}
                    className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition-colors"
                  >
                    <Pencil className="w-4 h-4" aria-hidden="true" />
                  </button>
                )}
              </div>

              {isEditing ? (
                <div className="space-y-2">
                  <label
                    htmlFor={`budget-input-${item.category}`}
                    className="block text-xs font-medium text-slate-700"
                  >
                    Nuevo límite mensual ({currency})
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      id={`budget-input-${item.category}`}
                      type="number"
                      step="1"
                      min="1"
                      value={limitInput}
                      onChange={(e) => setLimitInput(e.target.value)}
                      className="flex-1 min-h-[44px] rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-mono text-slate-900 focus:bg-white focus:border-teal-700 focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => void handleSave(item.category)}
                      className="min-h-[44px] px-4 py-2 rounded-xl bg-teal-700 text-white text-xs font-medium hover:bg-teal-800"
                    >
                      Guardar
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditingCat(null)}
                      className="min-h-[44px] px-3 py-2 rounded-xl border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50"
                    >
                      Cancelar
                    </button>
                  </div>
                  {error && <p className="text-xs text-rose-700 font-medium">{error}</p>}
                </div>
              ) : (
                <div>
                  <div className="flex items-center justify-between text-xs mb-2 font-mono tabular-nums">
                    <span className="text-slate-900 font-semibold">
                      {formatCurrency(item.spent, currency)} gastado
                    </span>
                    <span className="text-slate-500">
                      Límite: {formatCurrency(item.limitAmount, currency)} ({item.percent}%)
                    </span>
                  </div>
                  <div className="h-2.5 w-full rounded-full bg-slate-100 overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all ${barColor}`}
                      style={{ width: `${barWidth}%` }}
                    />
                  </div>
                  <p className="text-xs text-slate-500 mt-2 font-mono tabular-nums">
                    {item.remaining >= 0
                      ? `Disponible: ${formatCurrency(item.remaining, currency)}`
                      : `Excedido por: ${formatCurrency(Math.abs(item.remaining), currency)}`}
                  </p>
                </div>
              )}
            </section>
          );
        })}
      </div>
    </div>
  );
};
