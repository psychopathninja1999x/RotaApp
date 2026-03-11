/**
 * Firebase configuration for RotaApp.
 *
 * Set values in a .env file (see .env.example). They are loaded by app.config.js
 * and passed here via expo-constants. Get the values from Firebase Console:
 * Project settings → General → Your apps → Web app config.
 */

import Constants from 'expo-constants';

type FirebaseConfig = {
  apiKey: string;
  authDomain: string;
  projectId: string;
  storageBucket: string;
  messagingSenderId: string;
  appId: string;
};

const fromEnv = (): FirebaseConfig => ({
  apiKey: process.env.EXPO_PUBLIC_FIREBASE_API_KEY ?? '',
  authDomain: process.env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN ?? '',
  projectId: process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID ?? '',
  storageBucket: process.env.EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET ?? '',
  messagingSenderId: process.env.EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID ?? '',
  appId: process.env.EXPO_PUBLIC_FIREBASE_APP_ID ?? '',
});

const extra = Constants.expoConfig?.extra as { firebase?: FirebaseConfig } | undefined;
export const firebaseConfig: FirebaseConfig = extra?.firebase ?? fromEnv();

export const isFirebaseConfigured =
  Boolean(firebaseConfig.apiKey && firebaseConfig.projectId);
