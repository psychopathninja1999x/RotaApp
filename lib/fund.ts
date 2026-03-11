import {
  collection,
  addDoc,
  deleteDoc,
  doc,
  query,
  onSnapshot,
  serverTimestamp,
} from 'firebase/firestore';
import { db } from './firebase';

export const EXPENSE_CATEGORIES = [
  'Project',
  'Administrative',
  'Events & Activities',
  'District Obligations',
  'Membership',
  'Materials & Supplies',
  'Food & Catering',
  'Transportation',
  'Miscellaneous',
] as const;

export type ExpenseCategory = (typeof EXPENSE_CATEGORIES)[number];

export type FundExpense = {
  id: string;
  description: string;
  amount: number;
  category: ExpenseCategory | string;
  recordedBy: string;
  recordedByName: string;
  recordedAt: unknown;
};

const COL = 'fundExpenses';

/** Add a fund expense record to Firestore. Returns the new doc id. */
export async function addFundExpense(
  data: Omit<FundExpense, 'id' | 'recordedAt'>,
): Promise<string> {
  if (!db) throw new Error('Database not initialised.');
  const ref = await addDoc(collection(db, COL), {
    ...data,
    recordedAt: serverTimestamp(),
  });
  return ref.id;
}

/** Live listener – all fund expenses, sorted newest first. */
export function subscribeToFundExpenses(
  callback: (items: FundExpense[]) => void,
): () => void {
  if (!db) {
    callback([]);
    return () => {};
  }
  return onSnapshot(collection(db, COL), (snap) => {
    const items = snap.docs.map((d) => ({ id: d.id, ...d.data() } as FundExpense));
    items.sort((a, b) => {
      const ta = (a.recordedAt as { seconds?: number } | null)?.seconds ?? 0;
      const tb = (b.recordedAt as { seconds?: number } | null)?.seconds ?? 0;
      return tb - ta;
    });
    callback(items);
  });
}

/** Delete a fund expense record. */
export async function deleteFundExpense(id: string): Promise<void> {
  if (!db) return;
  await deleteDoc(doc(db, COL, id));
}
