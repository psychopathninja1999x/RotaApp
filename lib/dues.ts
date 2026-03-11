import {
  collection,
  addDoc,
  deleteDoc,
  doc,
  query,
  where,
  onSnapshot,
  serverTimestamp,
} from 'firebase/firestore';
import { db } from './firebase';

export type DuesContribution = {
  id: string;
  uid: string;
  displayName: string;
  monthKey: string;    // "YYYY-MM"  e.g. "2026-03"
  monthLabel: string;  // "March 2026"
  amount: number;
  recordedBy: string;
  recordedByName: string;
  recordedAt: unknown;
  note?: string;
};

const COL = 'dues';

/** Add a contribution record to Firestore. Returns the new doc id. */
export async function addContribution(
  data: Omit<DuesContribution, 'id' | 'recordedAt'>,
): Promise<string> {
  if (!db) throw new Error('Database not initialised.');
  const ref = await addDoc(collection(db, COL), {
    ...data,
    recordedAt: serverTimestamp(),
  });
  return ref.id;
}

/** Live listener – all contributions for one user, sorted newest first. */
export function subscribeToUserDues(
  uid: string,
  callback: (items: DuesContribution[]) => void,
): () => void {
  if (!db) {
    callback([]);
    return () => {};
  }
  const q = query(collection(db, COL), where('uid', '==', uid));
  return onSnapshot(q, (snap) => {
    const items = snap.docs.map((d) => ({ id: d.id, ...d.data() } as DuesContribution));
    // Sort client-side by recordedAt desc so no composite index needed
    items.sort((a, b) => {
      const ta = (a.recordedAt as { seconds?: number } | null)?.seconds ?? 0;
      const tb = (b.recordedAt as { seconds?: number } | null)?.seconds ?? 0;
      return tb - ta;
    });
    callback(items);
  });
}

/** Live listener – all contributions for a specific month key (e.g. "2026-03"). */
export function subscribeToMonthDues(
  monthKey: string,
  callback: (items: DuesContribution[]) => void,
): () => void {
  if (!db) {
    callback([]);
    return () => {};
  }
  const q = query(collection(db, COL), where('monthKey', '==', monthKey));
  return onSnapshot(q, (snap) => {
    const items = snap.docs.map((d) => ({ id: d.id, ...d.data() } as DuesContribution));
    items.sort((a, b) => {
      const ta = (a.recordedAt as { seconds?: number } | null)?.seconds ?? 0;
      const tb = (b.recordedAt as { seconds?: number } | null)?.seconds ?? 0;
      return tb - ta;
    });
    callback(items);
  });
}

/** Live listener – ALL contributions across all members (for total club fund). */
export function subscribeToAllDues(
  callback: (items: DuesContribution[]) => void,
): () => void {
  if (!db) {
    callback([]);
    return () => {};
  }
  return onSnapshot(collection(db, COL), (snap) => {
    callback(snap.docs.map((d) => ({ id: d.id, ...d.data() } as DuesContribution)));
  });
}

/** Delete a single contribution record. */
export async function deleteContribution(id: string): Promise<void> {
  if (!db) return;
  await deleteDoc(doc(db, COL, id));
}
