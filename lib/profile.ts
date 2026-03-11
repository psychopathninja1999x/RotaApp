import { doc, getDoc, setDoc, deleteDoc, collection, getDocs, serverTimestamp } from 'firebase/firestore';
import { updateEmail, updatePassword, updateProfile, verifyBeforeUpdateEmail, type User } from 'firebase/auth';
import { ref, uploadBytes, getDownloadURL } from 'firebase/storage';
import { db, storage, auth } from './firebase';

export type UserProfile = {
  uid: string;
  displayName: string;
  email?: string;
  photoUrl: string;
  membershipId: string;
  /** Contact phone number. */
  contactNumber?: string;
  designation: string;
  /** Human-readable date of birth, e.g. "March 10, 1995". */
  dateOfBirth?: string;
  /** Machine-readable DOB key (YYYY-MM-DD) for ordering/filtering. */
  dateOfBirthKey?: string;
  disabled?: boolean;
  updatedAt?: unknown;
};

const COL = 'users';

/** Load a user's profile from Firestore. */
export async function getProfile(uid: string): Promise<UserProfile | null> {
  if (!db) return null;
  const snap = await getDoc(doc(db, COL, uid));
  if (!snap.exists()) return null;
  return snap.data() as UserProfile;
}

/** Save (merge) a user profile to Firestore. */
export async function saveProfile(uid: string, data: Partial<UserProfile>): Promise<void> {
  if (!db) return;
  await setDoc(
    doc(db, COL, uid),
    { ...data, uid, updatedAt: serverTimestamp() },
    { merge: true }
  );
}

/** Upload a profile avatar and return the download URL. */
export async function uploadAvatar(uid: string, uri: string): Promise<string> {
  if (!storage) throw new Error('Storage not initialised.');
  const response = await fetch(uri);
  const blob = await response.blob();
  const storageRef = ref(storage, `avatars/${uid}/profile.jpg`);
  await uploadBytes(storageRef, blob);
  return getDownloadURL(storageRef);
}

/** Fetch all user profiles from Firestore. */
export async function getAllProfiles(): Promise<UserProfile[]> {
  if (!db) return [];
  const snap = await getDocs(collection(db, COL));
  return snap.docs.map((d) => d.data() as UserProfile);
}

/** Delete a user's Firestore profile document. */
export async function deleteProfile(uid: string): Promise<void> {
  if (!db) return;
  await deleteDoc(doc(db, COL, uid));
}

/** Toggle the disabled flag on a user's Firestore profile. */
export async function setProfileDisabled(uid: string, disabled: boolean): Promise<void> {
  if (!db) return;
  await setDoc(doc(db, COL, uid), { disabled, updatedAt: serverTimestamp() }, { merge: true });
}

/** Update the Firebase Auth display name + photoURL. */
export async function updateAuthProfile(
  user: User,
  displayName: string,
  photoURL?: string
): Promise<void> {
  await updateProfile(user, { displayName, photoURL: photoURL ?? user.photoURL ?? '' });
}

/** Update the Firebase Auth email.
 * On web/native, this sends a verification link to the new email.
 * The email is only applied after the user clicks the verification link.
 */
export async function updateAuthEmail(user: User, newEmail: string): Promise<void> {
  await verifyBeforeUpdateEmail(user, newEmail);
}

/** Update the Firebase Auth password. */
export async function updateAuthPassword(user: User, newPassword: string): Promise<void> {
  await updatePassword(user, newPassword);
}
