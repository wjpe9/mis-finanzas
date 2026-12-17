import React, { useMemo, useState } from 'react';
import { Pencil, Plus, Search, Trash2 } from 'lucide-react';
import {
  CATEGORIES,
  CurrencyCode,
  SOURCE_LABELS,
  TransactionCategory,
  TransactionRecord,
  TransactionType,
} from '../types/finance';
import { filterTransactions, formatCurrency } from '../utils/financeLogic';
import { CategoryIcon } from './CategoryIcon';

interface TransactionsViewProps {
  transactions: TransactionRecord[];
  currency: CurrencyCode;
  onEdit: (tx: TransactionRecord) => void;
  onDelete: (txId: string) => void;
  onOpenNew: () => void;
}

export const TransactionsView: React.FC<TransactionsViewProps> = ({
  transactions,
  currency,
  onEdit,
  onDelete,
  onOpenNew,
}) => {
  const [typeFilter, setTypeFilter] = useState<'all' | TransactionType>('all');
  const [categoryFilter, setCategoryFilter] = useState<'all' | TransactionCategory>('all');
  const [query, setQuery] = useState('');

  const filtered = useMemo(
    () =>
      filterTransactions(transactions, {
        type: typeFilter,
        category: categoryFilter,
        query,
      }),
    [transactions, typeFilter, categoryFilter, query],
  );

  const totals = useMemo(() => {
    let income = 0;
    let expense = 0;
    for (const tx of filtered) {
      if (tx.type === 'income') income += tx.amount;
      else expense += tx.amount;
    }
    return { income, expense };
  }, [filtered]);

  return (
    <div className="space-y-5">
      {/* Toolbar */}
      <section
        aria-label="Filtros de movimientos"
        className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-3"
      >
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 flex-1">
          <div className="relative flex-1 max-w-md">
            <Search
              className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <label htmlFor="tx-search" className="sr-only">
              Buscar movimientos
            </label>
            <input
              id="tx-search"
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Buscar por concepto..."
              className="w-full min-h-[44px] rounded-xl border border-slate-200 bg-slate-50 pl-10 pr-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:bg-white focus:border-teal-700 focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="tx-cat-filter" className="sr-only">
              Filtrar por categoría
            </label>
            <select
              id="tx-cat-filter"
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value as 'all' | TransactionCategory)}
              className="w-full sm:w-48 min-h-[44px] rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm text-slate-900 focus:bg-white focus:border-teal-700 focus:outline-none"
            >
              <option value="all">Todas las categorías</option>
              {Object.values(CATEGORIES).map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex items-center justify-between sm:justify-end gap-3">
          <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-xl" role="group" aria-label="Filtrar por tipo">
            {(
              [
                { id: 'all', label: 'Todos' },
                { id: 'expense', label: 'Gastos' },
                { id: 'income', label: 'Ingresos' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setTypeFilter(opt.id)}
                className={`min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                  typeFilter === opt.id
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Summary strip */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-xs text-slate-600">
        <span>
          Mostrando <strong className="font-mono text-slate-900">{filtered.length}</strong> movimientos
        </span>
        <div className="flex items-center gap-4 font-mono tabular-nums">
          <span className="text-emerald-700">+{formatCurrency(totals.income, currency)}</span>
          <span className="text-rose-700">-{formatCurrency(totals.expense, currency)}</span>
        </div>
      </div>

      {/* Ledger list */}
      <section aria-label="Listado de movimientos" className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
        {filtered.length === 0 ? (
          <div className="p-10 text-center">
            <p className="text-sm font-medium text-slate-900">No encontramos movimientos con esos filtros</p>
            <p className="text-xs text-slate-500 mt-1 mb-5">
              Prueba limpiando la búsqueda o registra un nuevo gasto o ingreso.
            </p>
            <div className="flex items-center justify-center gap-3">
              {(typeFilter !== 'all' || categoryFilter !== 'all' || query) && (
                <button
                  type="button"
                  onClick={() => {
                    setTypeFilter('all');
                    setCategoryFilter('all');
                    setQuery('');
                  }}
                  className="min-h-[44px] px-4 py-2 rounded-xl border border-slate-200 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  Limpiar filtros
                </button>
              )}
              <button
                type="button"
                onClick={onOpenNew}
                className="min-h-[44px] inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-teal-700 text-white text-sm font-medium hover:bg-teal-800"
              >
                <Plus className="w-4 h-4" aria-hidden="true" />
                Nuevo movimiento
              </button>
            </div>
          </div>
        ) : (
          <ul className="divide-y divide-slate-100">
            {filtered.map((tx) => {
              const cat = CATEGORIES[tx.category] ?? CATEGORIES.other;
              return (
                <li
                  key={tx.id}
                  className="px-4 sm:px-6 py-3.5 flex items-center justify-between gap-3 hover:bg-slate-50/70 transition-colors"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <CategoryIcon category={tx.category} size="md" />
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-slate-900 truncate">{tx.note}</p>
                      <p className="text-xs text-slate-500 flex flex-wrap items-center gap-1.5 mt-0.5">
                        <span>{cat.label}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono">{tx.occurredAt}</span>
                        <span aria-hidden="true">·</span>
                        <span>{SOURCE_LABELS[tx.source]}</span>
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 sm:gap-3 shrink-0">
                    <span
                      className={`text-sm sm:text-base font-mono font-semibold tabular-nums ${
                        tx.type === 'income' ? 'text-emerald-700' : 'text-slate-900'
                      }`}
                    >
                      {tx.type === 'income' ? '+' : '-'}
                      {formatCurrency(tx.amount, currency)}
                    </span>
                    <div className="flex items-center">
                      <button
                        type="button"
                        onClick={() => onEdit(tx)}
                        aria-label={`Editar ${tx.note}`}
                        className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
                      >
                        <Pencil className="w-4 h-4" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDelete(tx.id)}
                        aria-label={`Eliminar ${tx.note}`}
                        className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-400 hover:text-rose-700 hover:bg-rose-50 transition-colors"
                      >
                        <Trash2 className="w-4 h-4" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
};
