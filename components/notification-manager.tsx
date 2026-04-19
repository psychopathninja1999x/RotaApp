import { useEffect } from 'react';
import {
  scheduleClubDuesReminders,
  checkAndNotifyBirthdays,
  initNotifications,
  sendLocalNotification,
} from '@/lib/notifications';
import {
  registerForPushNotificationsAsync,
  savePushTokenToFirestore,
} from '@/lib/push-tokens';
import { subscribeToNewCommunityComments } from '@/lib/community';
import { useAuth } from '@/contexts/auth-context';
import { useSettings } from '@/contexts/settings-context';

/**
 * Manages scheduled and real-time notifications when the user is logged in.
 * - Club dues reminders (15th and 30th of each month)
 * - Birthday notifications (on app open when it's someone's birthday)
 * - New community post comments
 * - Expo Push Token registration (for FCM/APNs when app is closed)
 */
export function NotificationManager() {
  const { user } = useAuth();
  const { notificationsEnabled, soundsEnabled, notificationSound } = useSettings();

  // Register Expo Push Token and save to Firestore (for Cloud Functions to send remote push)
  useEffect(() => {
    if (!user?.uid || !notificationsEnabled) return;
    void (async () => {
      const token = await registerForPushNotificationsAsync();
      if (token) {
        await savePushTokenToFirestore(user.uid, token).catch(() => {});
      }
    })();
  }, [user?.uid, notificationsEnabled]);

  useEffect(() => {
    if (!user || !notificationsEnabled) return;

    const opts = {
      playSound: soundsEnabled,
      sound: notificationSound === 'silent' ? null : notificationSound,
    };

    void initNotifications().then((granted) => {
      if (!granted) return;
      void scheduleClubDuesReminders(opts).catch(() => {});
      void checkAndNotifyBirthdays(opts).catch(() => {});
    });
  }, [user?.uid, notificationsEnabled, soundsEnabled, notificationSound]);

  useEffect(() => {
    if (!user || !notificationsEnabled) return;

    const opts = {
      playSound: soundsEnabled,
      sound: notificationSound === 'silent' ? null : notificationSound,
    };

    const unsub = subscribeToNewCommunityComments((payload) => {
      if (payload.commenterUserId === user?.uid) return; // Don't notify for own comments
      void sendLocalNotification(
        'New Comment',
        `${payload.commenterName}: ${payload.commentText}${payload.commentText.length >= 80 ? '...' : ''}`,
        opts
      ).catch(() => {});
    });

    return unsub;
  }, [user?.uid, notificationsEnabled, soundsEnabled, notificationSound]);

  return null;
}
