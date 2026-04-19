import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  increment,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  where,
  type Timestamp,
  type Unsubscribe,
  updateDoc,
} from 'firebase/firestore';
import { ref, uploadBytes, getDownloadURL } from 'firebase/storage';
import { db, storage } from './firebase';
import { getAllProfiles, type UserProfile } from './profile';

export type CommunityPost = {
  id: string;
  text: string;
  photoUrl: string;
  createdBy: string;
  createdByName: string;
  createdByPhotoUrl: string;
  createdByDesignation?: string;
  createdAt: Timestamp | null;
  commentCount: number;
  reactionCount: number;
   /** Optional type to distinguish system posts like birthdays. */
  type?: 'birthday' | 'general';
  /** Optional date key (YYYY-MM-DD) for birthday / scheduled posts. */
  metaDateKey?: string;
};

export type CommunityComment = {
  id: string;
  userId: string;
  userName: string;
  userPhotoUrl?: string;
  userDesignation?: string;
  text: string;
  createdAt: Timestamp | null;
};

export type CommunityReaction = {
  userId: string;
  userName: string;
  userPhotoUrl?: string;
  userDesignation?: string;
  reactedAt: Timestamp | null;
};

/** Subscribe to the community feed (latest 50). */
export function subscribeToCommunityPosts(
  onData: (posts: CommunityPost[]) => void
): Unsubscribe | null {
  if (!db) return null;
  const q = query(
    collection(db, 'communityPosts'),
    orderBy('createdAt', 'desc'),
    limit(50)
  );
  return onSnapshot(q, (snap) => {
    onData(snap.docs.map((d) => ({ id: d.id, ...d.data() } as CommunityPost)));
  });
}

/** Fetch the community feed (latest 50) once. */
export async function fetchCommunityPostsOnce(): Promise<CommunityPost[]> {
  if (!db) return [];
  const q = query(
    collection(db, 'communityPosts'),
    orderBy('createdAt', 'desc'),
    limit(50)
  );
  const snap = await getDocs(q);
  return snap.docs.map((d) => ({ id: d.id, ...d.data() } as CommunityPost));
}

/** Subscribe to comments for a community post. */
export function subscribeToCommunityComments(
  postId: string,
  onData: (comments: CommunityComment[]) => void
): Unsubscribe | null {
  if (!db) return null;
  const q = query(
    collection(db, 'communityPosts', postId, 'comments'),
    orderBy('createdAt', 'asc')
  );
  return onSnapshot(q, (snap) => {
    onData(
      snap.docs.map(
        (d) => ({ id: d.id, ...d.data() } as CommunityComment)
      )
    );
  });
}

/** Add a comment to a community post. */
export async function addCommunityComment(
  postId: string,
  userId: string,
  userName: string,
  text: string,
  userDesignation?: string,
  userPhotoUrl?: string
): Promise<void> {
  if (!db) return;
  await addDoc(collection(db, 'communityPosts', postId, 'comments'), {
    userId,
    userName,
    userPhotoUrl: userPhotoUrl ?? '',
    userDesignation: userDesignation ?? '',
    text,
    createdAt: serverTimestamp(),
  });
  await updateDoc(doc(db, 'communityPosts', postId), {
    commentCount: increment(1),
  });
}

/** Upload a community image and return its download URL. */
async function uploadCommunityImage(uri: string, postId: string): Promise<string> {
  if (!storage) throw new Error('Firebase Storage is not initialised.');
  const response = await fetch(uri);
  const blob = await response.blob();
  const storageRef = ref(storage, `community/${postId}/photo.jpg`);
  await uploadBytes(storageRef, blob);
  return getDownloadURL(storageRef);
}

/** Create a community post (and optionally upload a photo). */
export async function createCommunityPost(
  text: string,
  imageUri: string | null,
  userId: string,
  userName: string,
  userPhotoUrl?: string,
  userDesignation?: string
): Promise<string | null> {
  if (!db) return null;
  const docRef = await addDoc(collection(db, 'communityPosts'), {
    text,
    photoUrl: '',
    createdBy: userId,
    createdByName: userName,
    createdByPhotoUrl: userPhotoUrl ?? '',
    createdByDesignation: userDesignation ?? '',
    createdAt: serverTimestamp(),
    commentCount: 0,
    reactionCount: 0,
    type: 'general',
    metaDateKey: '',
  });
  if (imageUri) {
    const photoUrl = await uploadCommunityImage(imageUri, docRef.id);
    await updateDoc(docRef, { photoUrl });
  }
  return docRef.id;
}

export type NewCommunityCommentPayload = {
  postId: string;
  commentText: string;
  commenterName: string;
  commenterUserId: string;
};

/**
 * Subscribe to new comments on recent community posts. Calls onNewComment when
 * a new comment is added to any of the latest posts. Use for push notifications.
 * Skips the initial snapshot to avoid notifying for existing comments.
 */
export function subscribeToNewCommunityComments(
  onNewComment: (payload: NewCommunityCommentPayload) => void
): (() => void) {
  if (!db) return () => {};

  const commentUnsubs = new Map<string, () => void>();

  const postsUnsub = onSnapshot(
    query(
      collection(db, 'communityPosts'),
      orderBy('createdAt', 'desc'),
      limit(15)
    ),
    (postSnap) => {
      const newPostIds = new Set(postSnap.docs.map((d) => d.id));

      // Unsubscribe from comments for posts that left the top 15
      for (const pid of commentUnsubs.keys()) {
        if (!newPostIds.has(pid)) {
          commentUnsubs.get(pid)?.();
          commentUnsubs.delete(pid);
        }
      }

      // Subscribe to comments for new posts
      for (const docSnap of postSnap.docs) {
        const pid = docSnap.id;
        if (commentUnsubs.has(pid)) continue;

        let initialDone = false;
        const commentsUnsub = onSnapshot(
          query(
            collection(db, 'communityPosts', pid, 'comments'),
            orderBy('createdAt', 'desc'),
            limit(50)
          ),
          (commentSnap) => {
            if (!initialDone) {
              initialDone = true;
              return;
            }
            for (const change of commentSnap.docChanges()) {
              if (change.type === 'added') {
                const d = change.doc.data();
                onNewComment({
                  postId: pid,
                  commentText: (d?.text ?? '').toString().slice(0, 80),
                  commenterName: (d?.userName ?? 'Someone').toString(),
                  commenterUserId: (d?.userId ?? '').toString(),
                });
              }
            }
          }
        );
        commentUnsubs.set(pid, commentsUnsub);
      }
    }
  );

  return () => {
    postsUnsub();
    commentUnsubs.forEach((u) => u());
    commentUnsubs.clear();
  };
}

/** Subscribe to reactions for a post (used to derive counts / current user reaction). */
export function subscribeToCommunityReactions(
  postId: string,
  onData: (reactions: CommunityReaction[]) => void
): Unsubscribe | null {
  if (!db) return null;
  const q = query(
    collection(db, 'communityPosts', postId, 'reactions'),
    orderBy('reactedAt', 'asc')
  );
  return onSnapshot(q, (snap) => {
    onData(
      snap.docs.map(
        (d) => ({ userId: d.id, ...(d.data() as Omit<CommunityReaction, 'userId'>) })
      )
    );
  });
}

/** Toggle a simple "like" reaction on a post. */
export async function toggleCommunityReaction(
  postId: string,
  userId: string,
  userName?: string,
  userPhotoUrl?: string,
  userDesignation?: string
): Promise<boolean> {
  if (!db) return false;
  const reactionRef = doc(db, 'communityPosts', postId, 'reactions', userId);
  const postRef = doc(db, 'communityPosts', postId);

  const snap = await getDoc(reactionRef);
  if (snap.exists()) {
    // Unlike
    await deleteDoc(reactionRef);
    await updateDoc(postRef, { reactionCount: increment(-1) });
    return false;
  }

  await setDoc(reactionRef, {
    userName: userName ?? '',
    userPhotoUrl: userPhotoUrl ?? '',
    userDesignation: userDesignation ?? '',
    reactedAt: serverTimestamp(),
  });
  await updateDoc(postRef, { reactionCount: increment(1) });
  return true;
}

/** Delete a community post. */
export async function deleteCommunityPost(postId: string): Promise<void> {
  if (!db) return;
  await deleteDoc(doc(db, 'communityPosts', postId));
}

function parseDobString(dob: string): Date | null {
  if (!dob) return null;
  const direct = new Date(dob);
  if (!Number.isNaN(direct.getTime())) return direct;
  const match = dob.match(/^([A-Za-z]+)\s+(\d{1,2}),\s*(\d{4})$/);
  if (!match) return null;
  const [, monthName, dayStr, yearStr] = match;
  const monthIndex = [
    'january',
    'february',
    'march',
    'april',
    'may',
    'june',
    'july',
    'august',
    'september',
    'october',
    'november',
    'december',
  ].indexOf(monthName.toLowerCase());
  if (monthIndex === -1) return null;
  const y = Number(yearStr);
  const d = Number(dayStr);
  if (!y || !d) return null;
  const parsed = new Date(y, monthIndex, d);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function getBirthdayMonthDay(profile: UserProfile): { month: number; day: number } | null {
  if (profile.dateOfBirthKey && profile.dateOfBirthKey.length === 10) {
    const [, m, d] = profile.dateOfBirthKey.split('-').map(Number);
    if (m && d) return { month: m - 1, day: d };
  }
  if (profile.dateOfBirth) {
    const parsed = parseDobString(profile.dateOfBirth);
    if (parsed) return { month: parsed.getMonth(), day: parsed.getDate() };
  }
  return null;
}

/** Ensure a single birthday announcement post exists for today in the community feed. */
export async function ensureBirthdayAnnouncementForToday(
  currentUserId: string,
  currentUserName: string,
  currentUserPhotoUrl?: string,
  currentUserDesignation?: string
): Promise<void> {
  if (!db) return;

  const today = new Date();
  const year = today.getFullYear();
  const month = today.getMonth();
  const day = today.getDate();
  const todayKey = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;

  // Check if a birthday post already exists for today
  const existingQ = query(
    collection(db, 'communityPosts'),
    where('type', '==', 'birthday'),
    where('metaDateKey', '==', todayKey),
    limit(1)
  );
  const snap = await getDocs(existingQ);
  if (!snap.empty) return;

  // Find members whose birthday is today (by month/day)
  const profiles = await getAllProfiles();
  const birthdayMembers = profiles.filter((p) => {
    const md = getBirthdayMonthDay(p);
    return md != null && md.month === month && md.day === day;
  });

  if (birthdayMembers.length === 0) return;

  const names = birthdayMembers.map((p) => p.displayName || p.email || 'Member');
  const namesText =
    names.length === 1
      ? names[0]
      : names.length === 2
      ? `${names[0]} and ${names[1]}`
      : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;

  const text = `Birthday Announcement\n\nToday we celebrate the birthday of ${namesText}. Please join us in greeting ${
    birthdayMembers.length === 1 ? 'our member' : 'our members'
  } a happy birthday!`;

  const postRef = await addDoc(collection(db, 'communityPosts'), {
    text,
    photoUrl: '',
    createdBy: currentUserId,
    createdByName: currentUserName,
    createdByPhotoUrl: currentUserPhotoUrl ?? '',
    createdByDesignation: currentUserDesignation ?? '',
    createdAt: serverTimestamp(),
    commentCount: 0,
    reactionCount: 0,
    type: 'birthday',
    metaDateKey: todayKey,
  });

  // No image upload for birthday posts for now
  if (!postRef) {
    return;
  }
}

/**
 * Update createdByPhotoUrl on all community posts created by a user.
 * Call this when the user uploads a new avatar.
 */
export async function updateCreatorPhotoInCommunityPosts(
  userId: string,
  photoUrl: string
): Promise<void> {
  if (!db) return;
  const q = query(
    collection(db, 'communityPosts'),
    where('createdBy', '==', userId)
  );
  const snap = await getDocs(q);
  const updates = snap.docs.map((d) =>
    updateDoc(d.ref, { createdByPhotoUrl: photoUrl })
  );
  await Promise.all(updates);
}


