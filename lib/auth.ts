import {
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signOut as firebaseSignOut,
  GoogleAuthProvider,
  signInWithCredential,
  sendPasswordResetEmail,
  sendEmailVerification,
  type User,
} from 'firebase/auth';
import { auth } from './firebase';

function requireAuth() {
  if (!auth) {
    throw new Error(
      'Firebase is not configured. For local dev, add EXPO_PUBLIC_FIREBASE_* to .env. ' +
      'For production APK, set them as EAS Secrets and rebuild (see EAS_BUILD.md).'
    );
  }
  return auth;
}

export async function signInWithEmail(email: string, password: string) {
  return signInWithEmailAndPassword(requireAuth(), email, password);
}

export async function signUpWithEmail(email: string, password: string) {
  return createUserWithEmailAndPassword(requireAuth(), email, password);
}

export async function signOut() {
  return firebaseSignOut(requireAuth());
}

export async function resetPassword(email: string) {
  return sendPasswordResetEmail(requireAuth(), email);
}

/** Send a Firebase verification email to the currently signed-in user. */
export async function sendVerificationEmail(user: User): Promise<void> {
  await sendEmailVerification(user);
}

export async function signInWithGoogleCredential(
  idToken: string | null,
  accessToken: string | null
) {
  const credential = GoogleAuthProvider.credential(idToken, accessToken);
  return signInWithCredential(requireAuth(), credential);
}
