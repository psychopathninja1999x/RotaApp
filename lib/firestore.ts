import {
  collection,
  doc,
  getDoc,
  getDocs,
  addDoc,
  setDoc,
  updateDoc,
  deleteDoc,
  query,
  orderBy,
  limit,
  where,
  onSnapshot,
  type Unsubscribe,
  type DocumentData,
  type QueryConstraint,
  type CollectionReference,
  type DocumentReference,
} from 'firebase/firestore';
import { db, isFirebaseConfigured } from './firebase';

/** Root collections - add your own as the app grows */
export const COLLECTIONS = {
  members: 'members',
  events: 'events',
  announcements: 'announcements',
} as const;

function getCol<T = DocumentData>(name: string): CollectionReference<T> | null {
  if (!isFirebaseConfigured || !db) return null;
  return collection(db, name) as CollectionReference<T>;
}

function getDocRef(path: string, ...pathSegments: string[]): DocumentReference | null {
  if (!isFirebaseConfigured || !db) return null;
  return doc(db, path, ...pathSegments);
}

/** Get a document by id */
export async function getDocument<T = DocumentData>(
  collectionName: string,
  documentId: string
): Promise<T | null> {
  const ref = getDocRef(collectionName, documentId);
  if (!ref) return null;
  const snap = await getDoc(ref);
  return snap.exists() ? (snap.data() as T) : null;
}

/** Get all documents in a collection (optionally with query constraints) */
export async function getCollection<T = DocumentData>(
  collectionName: string,
  ...constraints: QueryConstraint[]
): Promise<T[]> {
  const col = getCol(collectionName);
  if (!col) return [];
  const q = constraints.length > 0 ? query(col, ...constraints) : query(col);
  const snapshot = await getDocs(q);
  return snapshot.docs.map((d) => ({ id: d.id, ...d.data() } as T & { id: string }));
}

/** Add a new document with auto-generated id */
export async function addDocument<T extends DocumentData>(
  collectionName: string,
  data: T
): Promise<string | null> {
  const col = getCol(collectionName);
  if (!col) return null;
  const ref = await addDoc(col, data as DocumentData);
  return ref.id;
}

/** Set (overwrite) or create a document by id */
export async function setDocument<T extends DocumentData>(
  collectionName: string,
  documentId: string,
  data: T
): Promise<boolean> {
  const ref = getDocRef(collectionName, documentId);
  if (!ref) return false;
  await setDoc(ref, data as DocumentData);
  return true;
}

/** Update specific fields of a document */
export async function updateDocument(
  collectionName: string,
  documentId: string,
  data: DocumentData
): Promise<boolean> {
  const ref = getDocRef(collectionName, documentId);
  if (!ref) return false;
  await updateDoc(ref, data);
  return true;
}

/** Delete a document */
export async function deleteDocument(
  collectionName: string,
  documentId: string
): Promise<boolean> {
  const ref = getDocRef(collectionName, documentId);
  if (!ref) return false;
  await deleteDoc(ref);
  return true;
}

/** Subscribe to a collection in real time. Returns unsubscribe function. */
export function subscribeCollection<T = DocumentData>(
  collectionName: string,
  onData: (data: (T & { id: string })[]) => void,
  ...constraints: QueryConstraint[]
): Unsubscribe | null {
  const col = getCol(collectionName);
  if (!col) return null;
  const q = constraints.length > 0 ? query(col, ...constraints) : query(col);
  return onSnapshot(q, (snapshot) => {
    const data = snapshot.docs.map((d) => ({ id: d.id, ...d.data() } as T & { id: string }));
    onData(data);
  });
}

/** Subscribe to a single document in real time. Returns unsubscribe function. */
export function subscribeDocument<T = DocumentData>(
  collectionName: string,
  documentId: string,
  onData: (data: T | null) => void
): Unsubscribe | null {
  const ref = getDocRef(collectionName, documentId);
  if (!ref) return null;
  return onSnapshot(ref, (snapshot) => {
    onData(snapshot.exists() ? (snapshot.data() as T) : null);
  });
}

/** Common query helpers */
export const firestoreQuery = {
  orderBy,
  limit,
  where,
};
