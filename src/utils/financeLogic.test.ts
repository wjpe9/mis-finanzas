import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeBudgetProgress,
  computeSummary,
  filterTransactions,
  inferCategory,
  parseQuickEntry,
  validateTransactionInput,
} from './financeLogic';
import { BudgetRecord, TransactionRecord } from '../types/finance';

test('parseQuickEntry parses standard expense with category inference', () => {
  const res = parseQuickEntry('14.50 café con leche', '2026-12-17');
  assert.equal(res.ok, true);
  if (res.ok) {
    assert.equal(res.value.amount, 14.5);
    assert.equal(res.value.type, 'expense');
    assert.equal(res.value.category, 'food');
    assert.equal(res.value.note, 'Café con leche');
    assert.equal(res.value.occurredAt, '2026-12-17');
  }
});

test('parseQuickEntry parses income with + prefix or keyword', () => {
  const res1 = parseQuickEntry('+2500 salario diciembre', '2026-12-17');
  assert.equal(res1.ok, true);
  if (res1.ok) {
    assert.equal(res1.value.amount, 2500);
    assert.equal(res1.value.type, 'income');
    assert.equal(res1.value.category, 'salary');
  }

  const res2 = parseQuickEntry('ingreso 400 proyecto cliente', '2026-12-17');
  assert.equal(res2.ok, true);
  if (res2.ok) {
    assert.equal(res2.value.amount, 400);
    assert.equal(res2.value.type, 'income');
    assert.equal(res2.value.category, 'freelance');
  }
});

test('parseQuickEntry supports comma decimal and trailing number', () => {
  const res = parseQuickEntry('uber aeropuerto 28,75', '2026-12-17');
  assert.equal(res.ok, true);
  if (res.ok) {
    assert.equal(res.value.amount, 28.75);
    assert.equal(res.value.category, 'transport');
    assert.equal(res.value.note, 'Uber aeropuerto');
  }
});

test('parseQuickEntry rejects empty, missing amount, or missing note', () => {
  assert.equal(parseQuickEntry('').ok, false);
  assert.equal(parseQuickEntry('solo texto sin monto').ok, false);
  assert.equal(parseQuickEntry('50').ok, false);
  assert.equal(parseQuickEntry('0 café').ok, false);
});

test('inferCategory classifies Spanish keywords cleanly', () => {
  assert.equal(inferCategory('Farmacia del ahorro', 'expense'), 'health');
  assert.equal(inferCategory('Renta departamento', 'expense'), 'housing');
  assert.equal(inferCategory('Cine IMAX', 'expense'), 'leisure');
  assert.equal(inferCategory('Algo indefinido', 'expense'), 'other');
});

test('computeSummary calculates balance, monthly net, and daily series', () => {
  const txs: TransactionRecord[] = [
    {
      id: '1',
      ownerId: 'demo',
      amount: 2000,
      type: 'income',
      category: 'salary',
      note: 'Salario',
      source: 'manual',
      occurredAt: '2026-12-01',
      createdAtMs: 100,
    },
    {
      id: '2',
      ownerId: 'demo',
      amount: 500,
      type: 'expense',
      category: 'housing',
      note: 'Renta',
      source: 'manual',
      occurredAt: '2026-12-17',
      createdAtMs: 200,
    },
    {
      id: '3',
      ownerId: 'demo',
      amount: 100,
      type: 'expense',
      category: 'food',
      note: 'Supermercado',
      source: 'notification',
      occurredAt: '2026-12-17',
      createdAtMs: 300,
    },
  ];

  const summary = computeSummary(txs, '2026-12-17');
  assert.equal(summary.totalBalance, 1400);
  assert.equal(summary.monthIncome, 2000);
  assert.equal(summary.monthExpenses, 600);
  assert.equal(summary.monthNet, 1400);
  assert.equal(summary.savingsRate, 70);
  assert.equal(summary.categoryExpenses.housing, 500);
  assert.equal(summary.categoryExpenses.food, 100);
  assert.equal(summary.dailySeries.length, 7);
  assert.equal(summary.dailySeries[6].expense, 600);
});

test('computeBudgetProgress flags normal, warning, and exceeded statuses', () => {
  const budgets: BudgetRecord[] = [
    { category: 'food', ownerId: 'demo', limitAmount: 100 },
    { category: 'transport', ownerId: 'demo', limitAmount: 100 },
    { category: 'leisure', ownerId: 'demo', limitAmount: 100 },
  ];
  const txs: TransactionRecord[] = [
    {
      id: 'a',
      ownerId: 'demo',
      amount: 40,
      type: 'expense',
      category: 'food',
      note: 'Café',
      source: 'manual',
      occurredAt: '2026-12-17',
      createdAtMs: 1,
    },
    {
      id: 'b',
      ownerId: 'demo',
      amount: 85,
      type: 'expense',
      category: 'transport',
      note: 'Uber',
      source: 'manual',
      occurredAt: '2026-12-17',
      createdAtMs: 2,
    },
    {
      id: 'c',
      ownerId: 'demo',
      amount: 120,
      type: 'expense',
      category: 'leisure',
      note: 'Concierto',
      source: 'manual',
      occurredAt: '2026-12-17',
      createdAtMs: 3,
    },
  ];

  const progress = computeBudgetProgress(budgets, txs, '2026-12-17');
  assert.equal(progress[0].status, 'normal');
  assert.equal(progress[1].status, 'warning');
  assert.equal(progress[2].status, 'exceeded');
});

test('filterTransactions filters by type, category, and query and sorts newest first', () => {
  const txs: TransactionRecord[] = [
    {
      id: '1',
      ownerId: 'demo',
      amount: 10,
      type: 'expense',
      category: 'food',
      note: 'Café mañana',
      source: 'manual',
      occurredAt: '2026-12-15',
      createdAtMs: 10,
    },
    {
      id: '2',
      ownerId: 'demo',
      amount: 20,
      type: 'expense',
      category: 'food',
      note: 'Almuerzo centro',
      source: 'notification',
      occurredAt: '2026-12-17',
      createdAtMs: 20,
    },
    {
      id: '3',
      ownerId: 'demo',
      amount: 1000,
      type: 'income',
      category: 'salary',
      note: 'Nómina',
      source: 'manual',
      occurredAt: '2026-12-16',
      createdAtMs: 30,
    },
  ];

  const onlyExpenses = filterTransactions(txs, { type: 'expense', query: 'almuerzo' });
  assert.equal(onlyExpenses.length, 1);
  assert.equal(onlyExpenses[0].id, '2');

  const sortedAll = filterTransactions(txs, { type: 'all' });
  assert.deepEqual(sortedAll.map((t) => t.id), ['2', '3', '1']);
});

test('validateTransactionInput checks amount, note bounds, and date format', () => {
  assert.equal(validateTransactionInput({ amount: 25, note: 'Taxi', occurredAt: '2026-12-17' }).valid, true);
  assert.equal(validateTransactionInput({ amount: 0, note: 'Taxi', occurredAt: '2026-12-17' }).valid, false);
  assert.equal(validateTransactionInput({ amount: 25, note: '   ', occurredAt: '2026-12-17' }).valid, false);
  assert.equal(validateTransactionInput({ amount: 25, note: 'Taxi', occurredAt: '17/12/2026' }).valid, false);
});
