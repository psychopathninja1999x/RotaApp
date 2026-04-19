import {
  collection,
  doc,
  addDoc,
  getDoc,
  getDocs,
  updateDoc,
  deleteDoc,
  query,
  orderBy,
  limit,
  onSnapshot,
  serverTimestamp,
  increment,
  setDoc,
  where,
  type Timestamp,
  type Unsubscribe,
} from 'firebase/firestore';
import { ref, uploadBytes, getDownloadURL } from 'firebase/storage';
import { db, storage } from './firebase';

export type Project = {
  id: string;
  title: string;
  description: string;
  photoUrl: string;
  createdBy: string;
  createdByName: string;
  createdByPhotoUrl: string;
  createdByDesignation?: string;
  createdAt: Timestamp | null;
  joinCount: number;
  notJoinCount: number;
  commentCount: number;
  eventDate: string;
  /** Machine-readable event date key (YYYY-MM-DD) for calendar grouping. */
  eventDateKey?: string;
  location: string;
};

export type Comment = {
  id: string;
  userId: string;
  userName: string;
  userPhotoUrl?: string;
  userDesignation?: string;
  text: string;
  createdAt: Timestamp | null;
};

export type JoinedUser = {
  userId: string;
  userName: string;
  userPhotoUrl?: string;
  userDesignation?: string;
  joinedAt: Timestamp | null;
};

/** Subscribe to a single project document in real time. */
export function subscribeToProject(
  projectId: string,
  onData: (project: Project | null) => void
): Unsubscribe | null {
  if (!db) return null;
  return onSnapshot(doc(db, 'projects', projectId), (snap) => {
    if (!snap.exists()) {
      onData(null);
    } else {
      onData({ id: snap.id, ...snap.data() } as Project);
    }
  });
}

/** Subscribe to the list of users who joined a project in real time. */
export function subscribeToJoinedUsers(
  projectId: string,
  onData: (users: JoinedUser[]) => void
): Unsubscribe | null {
  if (!db) return null;
  const q = query(
    collection(db, 'projects', projectId, 'joins'),
    orderBy('joinedAt', 'asc')
  );
  return onSnapshot(q, (snap) => {
    onData(
      snap.docs.map((d) => {
        const data = d.data();
        return { ...data, userId: data.userId ?? d.id } as JoinedUser;
      })
    );
  });
}

/** Subscribe to the projects feed (latest 30). */
export function subscribeToProjects(
  onData: (projects: Project[]) => void
): Unsubscribe | null {
  if (!db) return null;
  const q = query(collection(db, 'projects'), orderBy('createdAt', 'desc'), limit(30));
  return onSnapshot(q, (snap) => {
    onData(snap.docs.map((d) => ({ id: d.id, ...d.data() } as Project)));
  });
}

/** Fetch the projects feed (latest 30) once. */
export async function fetchProjectsOnce(): Promise<Project[]> {
  if (!db) return [];
  const q = query(collection(db, 'projects'), orderBy('createdAt', 'desc'), limit(30));
  const snap = await getDocs(q);
  return snap.docs.map((d) => ({ id: d.id, ...d.data() } as Project));
}

export type UserProjectStatuses = {
  joined: Set<string>;
  notJoined: Set<string>;
};

/** Return the sets of project IDs the user has joined / declined. */
export async function getUserProjectStatuses(
  userId: string,
  projectIds: string[]
): Promise<UserProjectStatuses> {
  if (!db || projectIds.length === 0) return { joined: new Set(), notJoined: new Set() };
  const joined = new Set<string>();
  const notJoined = new Set<string>();
  await Promise.all(
    projectIds.map(async (pid) => {
      const [joinSnap, notJoinSnap] = await Promise.all([
        getDoc(doc(db!, 'projects', pid, 'joins', userId)),
        getDoc(doc(db!, 'projects', pid, 'notJoins', userId)),
      ]);
      if (joinSnap.exists()) joined.add(pid);
      if (notJoinSnap.exists()) notJoined.add(pid);
    })
  );
  return { joined, notJoined };
}

/**
 * Toggle "Join" for a project.
 * - If already joined → unjoin.
 * - If not joined → join (and remove from notJoins if present).
 * Returns true if now joined.
 */
export async function toggleJoin(
  projectId: string,
  userId: string,
  userName?: string,
  userPhotoUrl?: string,
  userDesignation?: string
): Promise<boolean> {
  if (!db) return false;
  const joinRef = doc(db, 'projects', projectId, 'joins', userId);
  const notJoinRef = doc(db, 'projects', projectId, 'notJoins', userId);
  const projectRef = doc(db, 'projects', projectId);

  const [joinSnap, notJoinSnap] = await Promise.all([
    getDoc(joinRef),
    getDoc(notJoinRef),
  ]);

  if (joinSnap.exists()) {
    // Already joined → unjoin
    await deleteDoc(joinRef);
    await updateDoc(projectRef, { joinCount: increment(-1) });
    return false;
  } else {
    // Not joined → join; also remove "not joining" if set
    const updates: Record<string, unknown> = { joinCount: increment(1) };
    if (notJoinSnap.exists()) {
      await deleteDoc(notJoinRef);
      updates.notJoinCount = increment(-1);
    }
    await setDoc(joinRef, {
      userId,
      userName: userName ?? '',
      userPhotoUrl: userPhotoUrl ?? '',
      userDesignation: userDesignation ?? '',
      joinedAt: serverTimestamp(),
    });
    await updateDoc(projectRef, updates);
    return true;
  }
}

/**
 * Toggle "Not Join" for a project.
 * - If already declined → un-decline.
 * - If not declined → decline (and remove from joins if present).
 * Returns true if now declined.
 */
export async function toggleNotJoin(projectId: string, userId: string): Promise<boolean> {
  if (!db) return false;
  const joinRef = doc(db, 'projects', projectId, 'joins', userId);
  const notJoinRef = doc(db, 'projects', projectId, 'notJoins', userId);
  const projectRef = doc(db, 'projects', projectId);

  const [joinSnap, notJoinSnap] = await Promise.all([
    getDoc(joinRef),
    getDoc(notJoinRef),
  ]);

  if (notJoinSnap.exists()) {
    // Already declined → un-decline
    await deleteDoc(notJoinRef);
    await updateDoc(projectRef, { notJoinCount: increment(-1) });
    return false;
  } else {
    // Not declined → decline; also remove "joined" if set
    const updates: Record<string, unknown> = { notJoinCount: increment(1) };
    if (joinSnap.exists()) {
      await deleteDoc(joinRef);
      updates.joinCount = increment(-1);
    }
    await setDoc(notJoinRef, { userId, declinedAt: serverTimestamp() });
    await updateDoc(projectRef, updates);
    return true;
  }
}

/** Subscribe to comments for a project in real time. */
export function subscribeToComments(
  projectId: string,
  onData: (comments: Comment[]) => void
): Unsubscribe | null {
  if (!db) return null;
  const q = query(
    collection(db, 'projects', projectId, 'comments'),
    orderBy('createdAt', 'asc')
  );
  return onSnapshot(q, (snap) => {
    onData(snap.docs.map((d) => ({ id: d.id, ...d.data() } as Comment)));
  });
}

/** Add a comment to a project. */
export async function addComment(
  projectId: string,
  userId: string,
  userName: string,
  text: string,
  userDesignation?: string,
  userPhotoUrl?: string
): Promise<void> {
  if (!db) return;
  await addDoc(collection(db, 'projects', projectId, 'comments'), {
    userId,
    userName,
    userPhotoUrl: userPhotoUrl ?? '',
    userDesignation: userDesignation ?? '',
    text,
    createdAt: serverTimestamp(),
  });
  await updateDoc(doc(db, 'projects', projectId), { commentCount: increment(1) });
}

/** Upload a project photo to Firebase Storage, returns download URL. */
async function uploadProjectImage(uri: string, projectId: string): Promise<string> {
  if (!storage) throw new Error('Firebase Storage is not initialised.');
  const response = await fetch(uri);
  const blob = await response.blob();
  const storageRef = ref(storage, `projects/${projectId}/photo.jpg`);
  await uploadBytes(storageRef, blob);
  return getDownloadURL(storageRef);
}

/** Create a project document (and optionally upload a photo). */
export async function createProject(
  title: string,
  description: string,
  imageUri: string | null,
  userId: string,
  userName: string,
  eventDate: string,
  location: string,
  userPhotoUrl?: string,
  userDesignation?: string,
  eventDateKey?: string
): Promise<string | null> {
  if (!db) return null;
  const docRef = await addDoc(collection(db, 'projects'), {
    title,
    description,
    photoUrl: '',
    createdBy: userId,
    createdByName: userName,
    createdByPhotoUrl: userPhotoUrl ?? '',
    createdByDesignation: userDesignation ?? '',
    createdAt: serverTimestamp(),
    joinCount: 0,
    notJoinCount: 0,
    commentCount: 0,
    eventDate,
    eventDateKey: eventDateKey ?? '',
    location,
  });
  if (imageUri) {
    const photoUrl = await uploadProjectImage(imageUri, docRef.id);
    await updateDoc(docRef, { photoUrl });
  }
  return docRef.id;
}

/** Delete a project. */
export async function deleteProject(projectId: string): Promise<void> {
  if (!db) return;
  await deleteDoc(doc(db, 'projects', projectId));
}

/**
 * Update createdByPhotoUrl on all projects created by a user.
 * Call this when the user uploads a new avatar.
 */
export async function updateCreatorPhotoInProjects(
  userId: string,
  photoUrl: string
): Promise<void> {
  if (!db) return;
  const q = query(
    collection(db, 'projects'),
    where('createdBy', '==', userId)
  );
  const snap = await getDocs(q);
  const updates = snap.docs.map((d) =>
    updateDoc(d.ref, { createdByPhotoUrl: photoUrl })
  );
  await Promise.all(updates);
}
