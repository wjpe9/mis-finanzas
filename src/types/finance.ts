export type TransactionType = 'expense' | 'income';

export type ExpenseCategory =
  | 'food'
  | 'transport'
  | 'housing'
  | 'leisure'
  | 'health'
  | 'shopping'
  | 'other';

export type IncomeCategory = 'salary' | 'freelance' | 'other';

export type TransactionCategory = ExpenseCategory | IncomeCategory;

export type TransactionSource = 'manual' | 'quick_bar' | 'notification';

export type CurrencyCode = 'USD' | 'MXN' | 'EUR' | 'COP' | 'ARS' | 'PEN' | 'CLP';

export interface TransactionRecord {
  id: string;
  ownerId: string;
  amount: number;
  type: TransactionType;
  category: TransactionCategory;
  note: string;
  source: TransactionSource;
  occurredAt: string; // YYYY-MM-DD
  createdAtMs: number;
}

export interface BudgetRecord {
  category: ExpenseCategory;
  ownerId: string;
  limitAmount: number;
}

export interface UserPreferences {
  uid: string;
  currency: CurrencyCode;
  monthlyGoal: number;
  reminderEnabled: boolean;
  reminderTime: string; // HH:MM
}

export interface CategoryMeta {
  id: TransactionCategory;
  label: string;
  type: 'expense' | 'income' | 'both';
  accentClass: string;
  barColor: string;
}

export const NOTE_MAX_LENGTH = 120;
export const MAX_AMOUNT = 100000000;
export const ID_PATTERN = /^[a-zA-Z0-9_-]+$/;
export const OCCURRED_AT_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
export const REMINDER_TIME_PATTERN = /^([01]\d|2[0-3]):([0-5]\d)$/;

export const CURRENCIES: { code: CurrencyCode; label: string; symbol: string }[] = [
  { code: 'USD', label: 'USD ($)', symbol: '$' },
  { code: 'MXN', label: 'MXN ($)', symbol: '$' },
  { code: 'EUR', label: 'EUR (€)', symbol: '€' },
  { code: 'COP', label: 'COP ($)', symbol: '$' },
  { code: 'ARS', label: 'ARS ($)', symbol: '$' },
  { code: 'PEN', label: 'PEN (S/)', symbol: 'S/' },
  { code: 'CLP', label: 'CLP ($)', symbol: '$' },
];

export const CATEGORIES: Record<TransactionCategory, CategoryMeta> = {
  food: {
    id: 'food',
    label: 'Alimentación',
    type: 'expense',
    accentClass: 'text-amber-700 bg-amber-50',
    barColor: '#D97706',
  },
  transport: {
    id: 'transport',
    label: 'Transporte',
    type: 'expense',
    accentClass: 'text-sky-700 bg-sky-50',
    barColor: '#0284C7',
  },
  housing: {
    id: 'housing',
    label: 'Hogar y servicios',
    type: 'expense',
    accentClass: 'text-indigo-700 bg-indigo-50',
    barColor: '#4F46E5',
  },
  leisure: {
    id: 'leisure',
    label: 'Ocio',
    type: 'expense',
    accentClass: 'text-rose-700 bg-rose-50',
    barColor: '#E11D48',
  },
  health: {
    id: 'health',
    label: 'Salud',
    type: 'expense',
    accentClass: 'text-emerald-700 bg-emerald-50',
    barColor: '#059669',
  },
  shopping: {
    id: 'shopping',
    label: 'Compras',
    type: 'expense',
    accentClass: 'text-violet-700 bg-violet-50',
    barColor: '#7C3AED',
  },
  salary: {
    id: 'salary',
    label: 'Salario',
    type: 'income',
    accentClass: 'text-teal-700 bg-teal-50',
    barColor: '#0F766E',
  },
  freelance: {
    id: 'freelance',
    label: 'Freelance',
    type: 'income',
    accentClass: 'text-teal-700 bg-teal-50',
    barColor: '#0D9488',
  },
  other: {
    id: 'other',
    label: 'Otros',
    type: 'both',
    accentClass: 'text-slate-700 bg-slate-100',
    barColor: '#475569',
  },
};

export const EXPENSE_CATEGORIES: ExpenseCategory[] = [
  'food',
  'transport',
  'housing',
  'leisure',
  'health',
  'shopping',
  'other',
];

export const INCOME_CATEGORIES: IncomeCategory[] = ['salary', 'freelance', 'other'];

export const SOURCE_LABELS: Record<TransactionSource, string> = {
  manual: 'Manual',
  quick_bar: 'Barra rápida',
  notification: 'Notificación',
};
