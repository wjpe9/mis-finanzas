import {
  BudgetRecord,
  CurrencyCode,
  EXPENSE_CATEGORIES,
  ExpenseCategory,
  MAX_AMOUNT,
  NOTE_MAX_LENGTH,
  OCCURRED_AT_PATTERN,
  TransactionCategory,
  TransactionRecord,
  TransactionType,
} from '../types/finance';

export interface ParsedQuickEntry {
  amount: number;
  type: TransactionType;
  category: TransactionCategory;
  note: string;
  occurredAt: string;
}

export interface QuickEntryParseResult {
  ok: true;
  value: ParsedQuickEntry;
}

export interface QuickEntryParseError {
  ok: false;
  error: string;
}

export function getTodayIsoDate(now: Date = new Date()): string {
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function getMonthKey(isoDate: string): string {
  return isoDate.slice(0, 7);
}

export function sanitizeNote(raw: string): string {
  return raw.replace(/\s+/g, ' ').trim().slice(0, NOTE_MAX_LENGTH);
}

const KEYWORD_CATEGORIES: Array<{
  category: TransactionCategory;
  type?: TransactionType;
  keywords: string[];
}> = [
  {
    category: 'salary',
    type: 'income',
    keywords: ['sueldo', 'salario', 'nomina', 'nómina', 'quincena', 'pago mensual', 'salary'],
  },
  {
    category: 'freelance',
    type: 'income',
    keywords: ['freelance', 'proyecto', 'cliente', 'consultoria', 'consultoría', 'venta', 'bono', 'reembolso'],
  },
  {
    category: 'food',
    type: 'expense',
    keywords: [
      'cafe', 'café', 'almuerzo', 'comida', 'cena', 'desayuno', 'super', 'supermercado',
      'mercado', 'restaurante', 'pizza', 'tacos', 'pan', 'agua', 'starbucks', 'rappi',
    ],
  },
  {
    category: 'transport',
    type: 'expense',
    keywords: [
      'uber', 'didi', 'taxi', 'metro', 'bus', 'camion', 'camión', 'gasolina',
      'estacionamiento', 'peaje', 'vuelo', 'tren', 'transporte',
    ],
  },
  {
    category: 'housing',
    type: 'expense',
    keywords: [
      'renta', 'alquiler', 'hipoteca', 'luz', 'agua', 'internet', 'wifi',
      'gas', 'telefono', 'teléfono', 'celular', 'mantenimiento', 'hogar',
    ],
  },
  {
    category: 'health',
    type: 'expense',
    keywords: [
      'farmacia', 'doctor', 'medico', 'médico', 'consulta', 'dentista',
      'gym', 'gimnasio', 'medicina', 'salud', 'terapia',
    ],
  },
  {
    category: 'leisure',
    type: 'expense',
    keywords: [
      'cine', 'netflix', 'spotify', 'juego', 'concierto', 'bar', 'cerveza',
      'suscripcion', 'suscripción', 'viaje', 'salida', 'ocio',
    ],
  },
  {
    category: 'shopping',
    type: 'expense',
    keywords: [
      'ropa', 'zapatos', 'amazon', 'mercadolibre', 'regalo', 'electronica',
      'electrónica', 'tienda', 'compra', 'compras',
    ],
  },
];

export function inferCategory(note: string, type: TransactionType): TransactionCategory {
  const lower = note.toLowerCase();
  for (const rule of KEYWORD_CATEGORIES) {
    if (rule.type && rule.type !== type) continue;
    if (rule.keywords.some((kw) => lower.includes(kw))) {
      return rule.category;
    }
  }
  return 'other';
}

export function parseQuickEntry(
  rawInput: string,
  defaultDate: string = getTodayIsoDate(),
): QuickEntryParseResult | QuickEntryParseError {
  const trimmed = rawInput.trim();
  if (!trimmed) {
    return { ok: false, error: 'Escribe un monto y una nota, por ejemplo: "12.50 café".' };
  }

  // Detect explicit leading + or - or income keywords
  let explicitType: TransactionType | null = null;
  let working = trimmed;

  if (working.startsWith('+')) {
    explicitType = 'income';
    working = working.slice(1).trim();
  } else if (working.startsWith('-')) {
    explicitType = 'expense';
    working = working.slice(1).trim();
  } else if (/^(ingreso|entrada|cobro|recibi|recibí)\b/i.test(working)) {
    explicitType = 'income';
    working = working.replace(/^(ingreso|entrada|cobro|recibi|recibí)\b/i, '').trim();
  } else if (/^(gasto|gaste|gasté|pague|pagué)\b/i.test(working)) {
    explicitType = 'expense';
    working = working.replace(/^(gasto|gaste|gasté|pague|pagué)\b/i, '').trim();
  }

  // Match number token (supports 1200, 12.50, 12,50, $45)
  const amountMatch = working.match(/(?:^|\s)\$?(\d+(?:[.,]\d{1,2})?)(?=\s|$)/);
  if (!amountMatch || amountMatch.index === undefined) {
    return { ok: false, error: 'Incluye un monto válido (ej. "18.50 almuerzo" o "+1500 salario").' };
  }

  const numericStr = amountMatch[1].replace(',', '.');
  const amount = Number.parseFloat(numericStr);
  if (!Number.isFinite(amount) || amount <= 0 || amount > MAX_AMOUNT) {
    return { ok: false, error: 'El monto debe ser mayor a 0 y menor a 100,000,000.' };
  }

  const fullMatchToken = amountMatch[0];
  const before = working.slice(0, amountMatch.index);
  const after = working.slice(amountMatch.index + fullMatchToken.length);
  const noteRaw = `${before} ${after}`.trim();
  const noteClean = sanitizeNote(noteRaw);

  if (!noteClean) {
    return { ok: false, error: 'Agrega una breve descripción junto al monto (ej. "45 taxi").' };
  }

  const capitalizedNote = noteClean.charAt(0).toUpperCase() + noteClean.slice(1);

  // Infer income from keywords if not explicitly marked
  let type: TransactionType = explicitType ?? 'expense';
  if (!explicitType) {
    const lowerNote = capitalizedNote.toLowerCase();
    const isLikelyIncome = KEYWORD_CATEGORIES
      .filter((r) => r.type === 'income')
      .some((r) => r.keywords.some((kw) => lowerNote.includes(kw)));
    if (isLikelyIncome) {
      type = 'income';
    }
  }

  const category = inferCategory(capitalizedNote, type);

  return {
    ok: true,
    value: {
      amount: Math.round(amount * 100) / 100,
      type,
      category,
      note: capitalizedNote,
      occurredAt: OCCURRED_AT_PATTERN.test(defaultDate) ? defaultDate : getTodayIsoDate(),
    },
  };
}

export interface ValidationResult {
  valid: boolean;
  errors: {
    amount?: string;
    note?: string;
    occurredAt?: string;
  };
}

export function validateTransactionInput(input: {
  amount: number | string;
  note: string;
  occurredAt: string;
}): ValidationResult {
  const errors: ValidationResult['errors'] = {};
  const numericAmount = typeof input.amount === 'number' ? input.amount : Number.parseFloat(input.amount);
  if (!Number.isFinite(numericAmount) || numericAmount <= 0 || numericAmount > MAX_AMOUNT) {
    errors.amount = 'Ingresa un monto válido mayor a 0.';
  }
  const cleanNote = sanitizeNote(input.note);
  if (cleanNote.length === 0) {
    errors.note = 'Escribe una descripción para el movimiento.';
  } else if (cleanNote.length > NOTE_MAX_LENGTH) {
    errors.note = `Máximo ${NOTE_MAX_LENGTH} caracteres.`;
  }
  if (!OCCURRED_AT_PATTERN.test(input.occurredAt)) {
    errors.occurredAt = 'Fecha inválida (usa formato YYYY-MM-DD).';
  }
  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}

export interface DailySpendPoint {
  date: string;
  label: string;
  expense: number;
  income: number;
}

export interface FinanceSummary {
  totalBalance: number;
  monthIncome: number;
  monthExpenses: number;
  monthNet: number;
  savingsRate: number;
  categoryExpenses: Record<ExpenseCategory, number>;
  dailySeries: DailySpendPoint[];
}

const WEEKDAY_SHORT = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];

export function computeSummary(
  transactions: TransactionRecord[],
  referenceDate: string = getTodayIsoDate(),
): FinanceSummary {
  const activeMonth = getMonthKey(referenceDate);

  let totalBalance = 0;
  let monthIncome = 0;
  let monthExpenses = 0;

  const categoryExpenses: Record<ExpenseCategory, number> = {
    food: 0,
    transport: 0,
    housing: 0,
    leisure: 0,
    health: 0,
    shopping: 0,
    other: 0,
  };

  // Build last 7 days window ending on referenceDate
  const [y, m, d] = referenceDate.split('-').map((n) => Number.parseInt(n, 10));
  const refDateObj = new Date(y, (m || 1) - 1, d || 1);
  const dailyMap = new Map<string, DailySpendPoint>();

  for (let offset = 6; offset >= 0; offset--) {
    const dt = new Date(refDateObj);
    dt.setDate(refDateObj.getDate() - offset);
    const iso = getTodayIsoDate(dt);
    const label = offset === 0 ? 'Hoy' : WEEKDAY_SHORT[dt.getDay()];
    dailyMap.set(iso, { date: iso, label, expense: 0, income: 0 });
  }

  for (const tx of transactions) {
    if (tx.type === 'income') {
      totalBalance += tx.amount;
    } else {
      totalBalance -= tx.amount;
    }

    if (getMonthKey(tx.occurredAt) === activeMonth) {
      if (tx.type === 'income') {
        monthIncome += tx.amount;
      } else {
        monthExpenses += tx.amount;
        const cat = (EXPENSE_CATEGORIES.includes(tx.category as ExpenseCategory)
          ? tx.category
          : 'other') as ExpenseCategory;
        categoryExpenses[cat] += tx.amount;
      }
    }

    const dayBucket = dailyMap.get(tx.occurredAt);
    if (dayBucket) {
      if (tx.type === 'expense') {
        dayBucket.expense += tx.amount;
      } else {
        dayBucket.income += tx.amount;
      }
    }
  }

  const monthNet = monthIncome - monthExpenses;
  const savingsRate =
    monthIncome > 0 ? Math.max(-100, Math.min(100, Math.round((monthNet / monthIncome) * 100))) : 0;

  return {
    totalBalance: Math.round(totalBalance * 100) / 100,
    monthIncome: Math.round(monthIncome * 100) / 100,
    monthExpenses: Math.round(monthExpenses * 100) / 100,
    monthNet: Math.round(monthNet * 100) / 100,
    savingsRate,
    categoryExpenses,
    dailySeries: Array.from(dailyMap.values()),
  };
}

export type BudgetStatus = 'normal' | 'warning' | 'exceeded';

export interface BudgetProgressItem {
  category: ExpenseCategory;
  limitAmount: number;
  spent: number;
  remaining: number;
  percent: number;
  status: BudgetStatus;
  statusLabel: string;
}

export function computeBudgetProgress(
  budgets: BudgetRecord[],
  transactions: TransactionRecord[],
  referenceDate: string = getTodayIsoDate(),
): BudgetProgressItem[] {
  const { categoryExpenses } = computeSummary(transactions, referenceDate);

  return budgets.map((budget) => {
    const spent = Math.round((categoryExpenses[budget.category] ?? 0) * 100) / 100;
    const limitAmount = budget.limitAmount;
    const ratio = limitAmount > 0 ? spent / limitAmount : 0;
    const percent = Math.round(ratio * 100);
    const remaining = Math.round((limitAmount - spent) * 100) / 100;

    let status: BudgetStatus = 'normal';
    let statusLabel = 'Dentro del límite';
    if (ratio >= 1) {
      status = 'exceeded';
      statusLabel = 'Límite excedido';
    } else if (ratio >= 0.8) {
      status = 'warning';
      statusLabel = 'Cerca del límite';
    }

    return {
      category: budget.category,
      limitAmount,
      spent,
      remaining,
      percent,
      status,
      statusLabel,
    };
  });
}

export function filterTransactions(
  transactions: TransactionRecord[],
  filters: {
    type?: 'all' | TransactionType;
    category?: 'all' | TransactionCategory;
    query?: string;
  },
): TransactionRecord[] {
  const q = (filters.query ?? '').trim().toLowerCase();
  return transactions
    .filter((tx) => {
      if (filters.type && filters.type !== 'all' && tx.type !== filters.type) return false;
      if (filters.category && filters.category !== 'all' && tx.category !== filters.category) return false;
      if (q && !tx.note.toLowerCase().includes(q)) return false;
      return true;
    })
    .sort((a, b) => {
      if (a.occurredAt !== b.occurredAt) return b.occurredAt.localeCompare(a.occurredAt);
      return b.createdAtMs - a.createdAtMs;
    });
}

export function formatCurrency(amount: number, currency: CurrencyCode = 'USD'): string {
  const abs = Math.abs(amount);
  const formatted = new Intl.NumberFormat('es-419', {
    style: 'currency',
    currency,
    currencyDisplay: 'narrowSymbol',
    minimumFractionDigits: abs % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(abs);

  return amount < 0 ? `-${formatted}` : formatted;
}
