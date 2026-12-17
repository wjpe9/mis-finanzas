import { BudgetRecord, TransactionRecord, UserPreferences } from '../types/finance';
import { getTodayIsoDate } from '../utils/financeLogic';

function daysAgoIso(days: number): string {
  const dt = new Date();
  dt.setDate(dt.getDate() - days);
  return getTodayIsoDate(dt);
}

export const DEFAULT_PREFERENCES: UserPreferences = {
  uid: 'local-demo',
  currency: 'USD',
  monthlyGoal: 1200,
  reminderEnabled: true,
  reminderTime: '20:30',
};

export function createDefaultBudgets(ownerId: string = 'local-demo'): BudgetRecord[] {
  return [
    { category: 'food', ownerId, limitAmount: 420 },
    { category: 'transport', ownerId, limitAmount: 160 },
    { category: 'housing', ownerId, limitAmount: 850 },
    { category: 'leisure', ownerId, limitAmount: 180 },
    { category: 'health', ownerId, limitAmount: 120 },
    { category: 'shopping', ownerId, limitAmount: 200 },
  ];
}

export function createSeedTransactions(): TransactionRecord[] {
  const now = Date.now();
  return [
    {
      id: 'seed_salary_1',
      ownerId: 'local-demo',
      amount: 2450,
      type: 'income',
      category: 'salary',
      note: 'Nómina mensual',
      source: 'manual',
      occurredAt: daysAgoIso(6),
      createdAtMs: now - 6 * 86400000,
    },
    {
      id: 'seed_housing_1',
      ownerId: 'local-demo',
      amount: 780,
      type: 'expense',
      category: 'housing',
      note: 'Alquiler e internet',
      source: 'manual',
      occurredAt: daysAgoIso(5),
      createdAtMs: now - 5 * 86400000,
    },
    {
      id: 'seed_food_1',
      ownerId: 'local-demo',
      amount: 64.5,
      type: 'expense',
      category: 'food',
      note: 'Supermercado semanal',
      source: 'quick_bar',
      occurredAt: daysAgoIso(4),
      createdAtMs: now - 4 * 86400000,
    },
    {
      id: 'seed_transport_1',
      ownerId: 'local-demo',
      amount: 18.2,
      type: 'expense',
      category: 'transport',
      note: 'Uber estación central',
      source: 'notification',
      occurredAt: daysAgoIso(3),
      createdAtMs: now - 3 * 86400000,
    },
    {
      id: 'seed_freelance_1',
      ownerId: 'local-demo',
      amount: 320,
      type: 'income',
      category: 'freelance',
      note: 'Diseño landing page',
      source: 'manual',
      occurredAt: daysAgoIso(2),
      createdAtMs: now - 2 * 86400000,
    },
    {
      id: 'seed_leisure_1',
      ownerId: 'local-demo',
      amount: 42,
      type: 'expense',
      category: 'leisure',
      note: 'Entradas de cine y cena',
      source: 'notification',
      occurredAt: daysAgoIso(1),
      createdAtMs: now - 86400000,
    },
    {
      id: 'seed_food_2',
      ownerId: 'local-demo',
      amount: 6.75,
      type: 'expense',
      category: 'food',
      note: 'Café y tostada',
      source: 'notification',
      occurredAt: daysAgoIso(0),
      createdAtMs: now - 3600000,
    },
  ];
}
