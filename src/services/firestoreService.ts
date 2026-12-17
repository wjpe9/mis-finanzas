import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { auth, db } from '../firebase';
import {
  BudgetRecord,
  ExpenseCategory,
  MAX_AMOUNT,
  NOTE_MAX_LENGTH,
  OCCURRED_AT_PATTERN,
  REMINDER_TIME_PATTERN,
  TransactionCategory,
  TransactionRecord,
  TransactionSource,
  TransactionType,
  UserPreferences,
} from '../types/finance';
import { createDefaultBudgets, DEFAULT_PREFERENCES } from '../data/seedData';
import { getTodayIsoDate, sanitizeNote } from '../utils/financeLogic';

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null,
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

function clampAmount(amount: number): number {
  const rounded = Math.round(amount * 100) / 100;
  if (!Number.isFinite(rounded) || rounded <= 0) return 0.01;
  return Math.min(rounded, MAX_AMOUNT);
}

export function generateFirestoreId(prefix: string = 'tx'): string {
  const rand = Math.random().toString(36).slice(2, 10);
  return `${prefix}_${Date.now()}_${rand}`.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64);
}

export async function ensureUserProfile(uid: string): Promise<void> {
  const userPath = `users/${uid}`;
  const userRef = doc(db, 'users', uid);
  try {
    const snap = await getDoc(userRef);
    if (!snap.exists()) {
      await setDoc(userRef, {
        uid,
        currency: DEFAULT_PREFERENCES.currency,
        monthlyGoal: DEFAULT_PREFERENCES.monthlyGoal,
        reminderEnabled: DEFAULT_PREFERENCES.reminderEnabled,
        reminderTime: DEFAULT_PREFERENCES.reminderTime,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      const batch = writeBatch(db);
      for (const b of createDefaultBudgets(uid)) {
        const bRef = doc(db, 'users', uid, 'budgets', b.category);
        batch.set(bRef, {
          category: b.category,
          ownerId: uid,
          limitAmount: b.limitAmount,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      await batch.commit();
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, userPath);
  }
}

export function subscribeUserProfile(
  uid: string,
  onData: (prefs: UserPreferences) => void,
  onError: (err: Error) => void,
): () => void {
  const path = `users/${uid}`;
  const ref = doc(db, 'users', uid);
  return onSnapshot(
    ref,
    (snap) => {
      if (!snap.exists()) return;
      const d = snap.data();
      onData({
        uid,
        currency: d.currency ?? DEFAULT_PREFERENCES.currency,
        monthlyGoal: typeof d.monthlyGoal === 'number' ? d.monthlyGoal : DEFAULT_PREFERENCES.monthlyGoal,
        reminderEnabled: Boolean(d.reminderEnabled),
        reminderTime:
          typeof d.reminderTime === 'string' && REMINDER_TIME_PATTERN.test(d.reminderTime)
            ? d.reminderTime
            : DEFAULT_PREFERENCES.reminderTime,
      });
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.GET, path);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    },
  );
}

export function subscribeTransactions(
  uid: string,
  onData: (items: TransactionRecord[]) => void,
  onError: (err: Error) => void,
): () => void {
  const path = `users/${uid}/transactions`;
  const q = query(
    collection(db, 'users', uid, 'transactions'),
    where('ownerId', '==', uid),
    limit(200),
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const rows: TransactionRecord[] = snapshot.docs.map((docSnap) => {
        const d = docSnap.data();
        const createdTs = d.createdAt instanceof Timestamp ? d.createdAt.toMillis() : Date.now();
        return {
          id: docSnap.id,
          ownerId: String(d.ownerId ?? uid),
          amount: Number(d.amount ?? 0),
          type: (d.type === 'income' ? 'income' : 'expense') as TransactionType,
          category: String(d.category ?? 'other') as TransactionCategory,
          note: String(d.note ?? ''),
          source: (d.source ?? 'manual') as TransactionSource,
          occurredAt: String(d.occurredAt ?? getTodayIsoDate()),
          createdAtMs: createdTs,
        };
      });
      onData(rows);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    },
  );
}

export function subscribeBudgets(
  uid: string,
  onData: (items: BudgetRecord[]) => void,
  onError: (err: Error) => void,
): () => void {
  const path = `users/${uid}/budgets`;
  const q = query(
    collection(db, 'users', uid, 'budgets'),
    where('ownerId', '==', uid),
    limit(20),
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const rows: BudgetRecord[] = snapshot.docs.map((docSnap) => {
        const d = docSnap.data();
        return {
          category: String(d.category ?? docSnap.id) as ExpenseCategory,
          ownerId: String(d.ownerId ?? uid),
          limitAmount: Number(d.limitAmount ?? 0),
        };
      });
      onData(rows);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    },
  );
}

export async function createCloudTransaction(
  uid: string,
  input: {
    amount: number;
    type: TransactionType;
    category: TransactionCategory;
    note: string;
    source: TransactionSource;
    occurredAt: string;
  },
): Promise<string> {
  await ensureUserProfile(uid);
  const txId = generateFirestoreId('tx');
  const path = `users/${uid}/transactions/${txId}`;
  const cleanNote = sanitizeNote(input.note).slice(0, NOTE_MAX_LENGTH) || 'Movimiento';
  const safeDate = OCCURRED_AT_PATTERN.test(input.occurredAt) ? input.occurredAt : getTodayIsoDate();

  try {
    await setDoc(doc(db, 'users', uid, 'transactions', txId), {
      id: txId,
      ownerId: uid,
      amount: clampAmount(input.amount),
      type: input.type,
      category: input.category,
      note: cleanNote,
      source: input.source,
      occurredAt: safeDate,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return txId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateCloudTransaction(
  uid: string,
  txId: string,
  patch: {
    amount: number;
    type: TransactionType;
    category: TransactionCategory;
    note: string;
    occurredAt: string;
  },
): Promise<void> {
  const path = `users/${uid}/transactions/${txId}`;
  const cleanNote = sanitizeNote(patch.note).slice(0, NOTE_MAX_LENGTH) || 'Movimiento';
  const safeDate = OCCURRED_AT_PATTERN.test(patch.occurredAt) ? patch.occurredAt : getTodayIsoDate();

  try {
    await updateDoc(doc(db, 'users', uid, 'transactions', txId), {
      amount: clampAmount(patch.amount),
      type: patch.type,
      category: patch.category,
      note: cleanNote,
      occurredAt: safeDate,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteCloudTransaction(uid: string, txId: string): Promise<void> {
  const path = `users/${uid}/transactions/${txId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'transactions', txId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function upsertCloudBudget(
  uid: string,
  category: ExpenseCategory,
  limitAmount: number,
): Promise<void> {
  await ensureUserProfile(uid);
  const path = `users/${uid}/budgets/${category}`;
  const ref = doc(db, 'users', uid, 'budgets', category);
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      await updateDoc(ref, {
        limitAmount: clampAmount(limitAmount),
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        category,
        ownerId: uid,
        limitAmount: clampAmount(limitAmount),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function updateCloudPreferences(
  uid: string,
  patch: Partial<Pick<UserPreferences, 'currency' | 'monthlyGoal' | 'reminderEnabled' | 'reminderTime'>>,
): Promise<void> {
  await ensureUserProfile(uid);
  const path = `users/${uid}`;
  const safePatch: Record<string, unknown> = {
    updatedAt: serverTimestamp(),
  };
  if (patch.currency !== undefined) safePatch.currency = patch.currency;
  if (patch.monthlyGoal !== undefined) {
    safePatch.monthlyGoal = Math.max(0, Math.min(MAX_AMOUNT, Math.round(patch.monthlyGoal * 100) / 100));
  }
  if (patch.reminderEnabled !== undefined) safePatch.reminderEnabled = Boolean(patch.reminderEnabled);
  if (patch.reminderTime !== undefined && REMINDER_TIME_PATTERN.test(patch.reminderTime)) {
    safePatch.reminderTime = patch.reminderTime;
  }

  try {
    await updateDoc(doc(db, 'users', uid), safePatch);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function importLocalTransactionsToCloud(
  uid: string,
  localTxs: TransactionRecord[],
): Promise<void> {
  await ensureUserProfile(uid);
  const path = `users/${uid}/transactions`;
  const batch = writeBatch(db);
  const subset = localTxs.slice(0, 10);
  for (const item of subset) {
    const txId = generateFirestoreId('imp');
    const ref = doc(db, 'users', uid, 'transactions', txId);
    batch.set(ref, {
      id: txId,
      ownerId: uid,
      amount: clampAmount(item.amount),
      type: item.type,
      category: item.category,
      note: sanitizeNote(item.note).slice(0, NOTE_MAX_LENGTH) || 'Movimiento',
      source: item.source,
      occurredAt: OCCURRED_AT_PATTERN.test(item.occurredAt) ? item.occurredAt : getTodayIsoDate(),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }
  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}
