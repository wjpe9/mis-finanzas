import React, { useMemo, useState } from 'react';
import { ArrowRight, Zap } from 'lucide-react';
import { CATEGORIES, CurrencyCode, TransactionSource } from '../types/finance';
import { formatCurrency, parseQuickEntry } from '../utils/financeLogic';

interface QuickEntryBarProps {
  currency: CurrencyCode;
  onQuickAdd: (entry: {
    amount: number;
    type: 'expense' | 'income';
    category: keyof typeof CATEGORIES;
    note: string;
    occurredAt: string;
    source: TransactionSource;
  }) => Promise<void> | void;
}

const EXAMPLES = ['12.50 café', '45 supermercado', '+1500 salario'];

export const QuickEntryBar: React.FC<QuickEntryBarProps> = ({ currency, onQuickAdd }) => {
  const [text, setText] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const preview = useMemo(() => {
    if (!text.trim()) return null;
    return parseQuickEntry(text);
  }, [text]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = parseQuickEntry(text);
    if (!parsed.ok) {
      setError(parsed.error);
      return;
    }
    setError(null);
    setSubmitting(true);
    try {
      await onQuickAdd({
        ...parsed.value,
        source: 'quick_bar',
      });
      setText('');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section
      aria-label="Registro rápido inteligente"
      className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
        <div className="flex items-center gap-2">
          <Zap className="w-4 h-4 text-teal-700 shrink-0" aria-hidden="true" />
          <h2 className="text-sm font-semibold text-slate-900">Registro rápido en una línea</h2>
        </div>
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-slate-500">
          <span>Ejemplos:</span>
          {EXAMPLES.map((ex) => (
            <button
              key={ex}
              type="button"
              onClick={() => {
                setText(ex);
                setError(null);
              }}
              className="text-teal-700 hover:text-teal-900 underline underline-offset-2 font-mono whitespace-nowrap"
            >
              {ex}
            </button>
          ))}
        </div>
      </div>

      <form onSubmit={handleSubmit} className="flex flex-col sm:flex-row gap-2.5">
        <div className="flex-1">
          <label htmlFor="quick-entry-input" className="sr-only">
            Escribe monto y concepto
          </label>
          <input
            id="quick-entry-input"
            type="text"
            value={text}
            onChange={(e) => {
              setText(e.target.value);
              if (error) setError(null);
            }}
            placeholder='Escribe ej. "14.50 almuerzo" o "+850 proyecto"...'
            className="w-full min-h-[44px] rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:bg-white focus:border-teal-700 focus:outline-none"
          />
        </div>
        <button
          type="submit"
          disabled={submitting}
          className="inline-flex items-center justify-center gap-2 min-h-[44px] rounded-xl bg-teal-700 px-5 py-2.5 text-sm font-medium text-white hover:bg-teal-800 disabled:opacity-60 transition-colors whitespace-nowrap shrink-0"
        >
          <span>Registrar</span>
          <ArrowRight className="w-4 h-4" aria-hidden="true" />
        </button>
      </form>

      {error && (
        <p role="alert" className="mt-2.5 text-xs font-medium text-rose-700">
          {error}
        </p>
      )}

      {!error && preview && preview.ok && (
        <div className="mt-2.5 flex flex-wrap items-center gap-2 text-xs text-slate-600">
          <span>Vista previa:</span>
          <span
            className={`font-mono font-semibold ${
              preview.value.type === 'income' ? 'text-emerald-700' : 'text-rose-700'
            }`}
          >
            {preview.value.type === 'income' ? '+' : '-'}
            {formatCurrency(preview.value.amount, currency)}
          </span>
          <span aria-hidden="true">·</span>
          <span className="font-medium text-slate-900">{preview.value.note}</span>
          <span aria-hidden="true">·</span>
          <span>{CATEGORIES[preview.value.category].label}</span>
        </div>
      )}
    </section>
  );
};
