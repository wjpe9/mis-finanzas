import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import {
  CATEGORIES,
  CurrencyCode,
  EXPENSE_CATEGORIES,
  INCOME_CATEGORIES,
  NOTE_MAX_LENGTH,
  TransactionCategory,
  TransactionRecord,
  TransactionType,
} from '../types/finance';
import { getTodayIsoDate, sanitizeNote, validateTransactionInput } from '../utils/financeLogic';

interface TransactionModalProps {
  isOpen: boolean;
  currency: CurrencyCode;
  editingTx: TransactionRecord | null;
  onClose: () => void;
  onSave: (payload: {
    id?: string;
    amount: number;
    type: TransactionType;
    category: TransactionCategory;
    note: string;
    occurredAt: string;
  }) => Promise<void> | void;
}

export const TransactionModal: React.FC<TransactionModalProps> = ({
  isOpen,
  currency,
  editingTx,
  onClose,
  onSave,
}) => {
  const [type, setType] = useState<TransactionType>('expense');
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState<TransactionCategory>('food');
  const [note, setNote] = useState('');
  const [occurredAt, setOccurredAt] = useState(getTodayIsoDate());
  const [errors, setErrors] = useState<{ amount?: string; note?: string; occurredAt?: string }>({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    if (editingTx) {
      setType(editingTx.type);
      setAmount(String(editingTx.amount));
      setCategory(editingTx.category);
      setNote(editingTx.note);
      setOccurredAt(editingTx.occurredAt);
    } else {
      setType('expense');
      setAmount('');
      setCategory('food');
      setNote('');
      setOccurredAt(getTodayIsoDate());
    }
    setErrors({});
  }, [isOpen, editingTx]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const availableCategories = type === 'expense' ? EXPENSE_CATEGORIES : INCOME_CATEGORIES;

  const handleTypeChange = (nextType: TransactionType) => {
    setType(nextType);
    const allowed = nextType === 'expense' ? EXPENSE_CATEGORIES : INCOME_CATEGORIES;
    if (!allowed.includes(category as never)) {
      setCategory(allowed[0]);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const validation = validateTransactionInput({ amount, note, occurredAt });
    if (!validation.valid) {
      setErrors(validation.errors);
      return;
    }

    setSaving(true);
    try {
      await onSave({
        id: editingTx?.id,
        amount: Math.round(Number.parseFloat(amount) * 100) / 100,
        type,
        category,
        note: sanitizeNote(note),
        occurredAt,
      });
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/50 backdrop-blur-xs sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="tx-modal-title"
    >
      <div className="w-full sm:max-w-lg rounded-t-3xl sm:rounded-2xl bg-white border border-slate-200 p-5 sm:p-6 max-h-[92vh] overflow-y-auto">
        <div className="w-10 h-1.5 bg-slate-200 rounded-full mx-auto mb-4 sm:hidden" aria-hidden="true" />
        <div className="flex items-center justify-between gap-4 mb-5">
          <h2 id="tx-modal-title" className="text-lg font-semibold text-slate-900">
            {editingTx ? 'Editar movimiento' : 'Nuevo movimiento'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar formulario de movimiento"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-xl" role="group" aria-label="Tipo de movimiento">
            <button
              type="button"
              onClick={() => handleTypeChange('expense')}
              className={`min-h-[44px] rounded-lg text-sm font-medium transition-colors ${
                type === 'expense'
                  ? 'bg-white text-rose-700 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Gasto
            </button>
            <button
              type="button"
              onClick={() => handleTypeChange('income')}
              className={`min-h-[44px] rounded-lg text-sm font-medium transition-colors ${
                type === 'income'
                  ? 'bg-white text-emerald-700 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Ingreso
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="tx-amount" className="block text-sm font-medium text-slate-700 mb-1.5">
                Monto ({currency})
              </label>
              <input
                id="tx-amount"
                type="number"
                step="0.01"
                min="0.01"
                value={amount}
                onChange={(e) => {
                  setAmount(e.target.value);
                  if (errors.amount) setErrors((prev) => ({ ...prev, amount: undefined }));
                }}
                placeholder="0.00"
                className="w-full min-h-[44px] rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-base font-mono text-slate-900 focus:bg-white focus:border-teal-700 focus:outline-none"
              />
              {errors.amount && (
                <p className="mt-1 text-xs text-rose-700 font-medium">{errors.amount}</p>
              )}
            </div>

            <div>
              <label htmlFor="tx-date" className="block text-sm font-medium text-slate-700 mb-1.5">
                Fecha
              </label>
              <input
                id="tx-date"
                type="date"
                value={occurredAt}
                onChange={(e) => {
                  setOccurredAt(e.target.value);
                  if (errors.occurredAt) setErrors((prev) => ({ ...prev, occurredAt: undefined }));
                }}
                className="w-full min-h-[44px] rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm font-mono text-slate-900 focus:bg-white focus:border-teal-700 focus:outline-none"
              />
              {errors.occurredAt && (
                <p className="mt-1 text-xs text-rose-700 font-medium">{errors.occurredAt}</p>
              )}
            </div>
          </div>

          <div>
            <label htmlFor="tx-category" className="block text-sm font-medium text-slate-700 mb-1.5">
              Categoría
            </label>
            <select
              id="tx-category"
              value={category}
              onChange={(e) => setCategory(e.target.value as TransactionCategory)}
              className="w-full min-h-[44px] rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm text-slate-900 focus:bg-white focus:border-teal-700 focus:outline-none"
            >
              {availableCategories.map((catId) => (
                <option key={catId} value={catId}>
                  {CATEGORIES[catId].label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="tx-note" className="block text-sm font-medium text-slate-700 mb-1.5">
              Descripción
            </label>
            <input
              id="tx-note"
              type="text"
              maxLength={NOTE_MAX_LENGTH}
              value={note}
              onChange={(e) => {
                setNote(e.target.value);
                if (errors.note) setErrors((prev) => ({ ...prev, note: undefined }));
              }}
              placeholder="Ej. Café con tostadas, Supermercado, Nómina..."
              className="w-full min-h-[44px] rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm text-slate-900 focus:bg-white focus:border-teal-700 focus:outline-none"
            />
            <div className="flex items-center justify-between mt-1">
              {errors.note ? (
                <p className="text-xs text-rose-700 font-medium">{errors.note}</p>
              ) : (
                <span />
              )}
              <span className="text-xs font-mono text-slate-400">
                {note.length}/{NOTE_MAX_LENGTH}
              </span>
            </div>
          </div>

          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] px-4 py-2 rounded-xl border border-slate-200 text-sm font-medium text-slate-700 hover:bg-slate-50 transition-colors"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={saving}
              className="min-h-[44px] px-5 py-2 rounded-xl bg-teal-700 text-white text-sm font-medium hover:bg-teal-800 disabled:opacity-60 transition-colors"
            >
              {saving ? 'Guardando...' : editingTx ? 'Guardar cambios' : 'Guardar movimiento'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
