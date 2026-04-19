/**
 * Expo Push Token registration for FCM/APNs delivery when app is closed.
 * Token is stored in Firestore so Firebase Cloud Functions can send push to all users.
 */
import { Platform } from 'react-native';
import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import Constants from 'expo-constants';
import { doc, setDoc, serverTimestamp } from 'firebase/firestore';
import { db } from './firebase';

/**
 * Register for push notifications and return the Expo Push Token.
 * Returns null on web, simulators, or when permissions are denied.
 */
export async function registerForPushNotificationsAsync(): Promise<string | null> {
  // Web and simulators don't support push
  if (Platform.OS === 'web') return null;
  if (!Device.isDevice) return null;

  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('default', {
      name: 'default',
      importance: Notifications.AndroidImportance.MAX,
      vibrationPattern: [0, 250, 250, 250],
      lightColor: '#FF231F7C',
    });
  }

  const { status: existingStatus } = await Notifications.getPermissionsAsync();
  let finalStatus = existingStatus;
  if (existingStatus !== 'granted') {
    const { status } = await Notifications.requestPermissionsAsync();
    finalStatus = status;
  }
  if (finalStatus !== 'granted') return null;

  const projectId =
    Constants?.expoConfig?.extra?.eas?.projectId ?? Constants?.easConfig?.projectId;
  if (!projectId) {
    console.warn('[Push] Project ID not found in app config');
    return null;
  }

  try {
    const pushToken = (await Notifications.getExpoPushTokenAsync({ projectId })).data;
    return pushToken;
  } catch (e) {
    console.warn('[Push] Failed to get push token:', e);
    return null;
  }
}

/**
 * Save the Expo Push Token to Firestore for the current user.
 * Cloud Functions use this to send push to all users when new content is posted.
 */
export async function savePushTokenToFirestore(
  userId: string,
  expoPushToken: string
): Promise<void> {
  if (!db) return;
  await setDoc(
    doc(db, 'users', userId),
    {
      expoPushToken,
      expoPushTokenUpdatedAt: serverTimestamp(),
    },
    { merge: true }
  );
}

/**
 * Remove push token when user signs out (optional - prevents stale tokens).
 */
export async function removePushTokenFromFirestore(userId: string): Promise<void> {
  if (!db) return;
  await setDoc(
    doc(db, 'users', userId),
    { expoPushToken: null, expoPushTokenUpdatedAt: serverTimestamp() },
    { merge: true }
  );
}
