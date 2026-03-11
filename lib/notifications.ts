import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

// Global handler so notifications show while app is foregrounded.
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

export async function initNotifications(): Promise<boolean> {
  const { status: existingStatus } = await Notifications.getPermissionsAsync();
  let finalStatus = existingStatus;
  if (existingStatus !== 'granted') {
    const { status } = await Notifications.requestPermissionsAsync();
    finalStatus = status;
  }
  if (finalStatus !== 'granted') {
    return false;
  }
  return true;
}

type NotificationOptions = {
  playSound?: boolean;
  sound?: string | null;
};

export async function sendLocalNotification(
  title: string,
  body: string,
  options: NotificationOptions = {}
): Promise<void> {
  const playSound = options.playSound ?? true;
  await Notifications.scheduleNotificationAsync({
    content: {
      title,
      body,
      sound: playSound ? options.sound ?? 'default' : undefined,
    },
    trigger: null,
  });
}

// -------- Project reminders --------

type ProjectLike = {
  id: string;
  title: string;
  eventDateKey?: string;
};

function parseDateKey(key: string): Date | null {
  if (!key || key.length !== 10) return null;
  const [y, m, d] = key.split('-').map(Number);
  if (!y || !m || !d) return null;
  const dt = new Date(y, m - 1, d);
  return Number.isNaN(dt.getTime()) ? null : dt;
}

/** Schedule reminders 3, 2, and 1 day before each upcoming project. */
export async function scheduleProjectReminders(
  projects: ProjectLike[],
  options: NotificationOptions = {}
): Promise<void> {
  const granted = await initNotifications();
  if (!granted) return;

  // Simple strategy: clear existing scheduled notifications and rebuild.
  await Notifications.cancelAllScheduledNotificationsAsync();

  const now = new Date();

  for (const project of projects) {
    if (!project.eventDateKey) continue;
    const eventDate = parseDateKey(project.eventDateKey);
    if (!eventDate) continue;

    // Use 9:00 AM local time for reminders
    eventDate.setHours(9, 0, 0, 0);

    const daysOffsets = [3, 2, 1];
    for (const offset of daysOffsets) {
      const triggerDate = new Date(eventDate);
      triggerDate.setDate(triggerDate.getDate() - offset);
      if (triggerDate <= now) continue;

      await Notifications.scheduleNotificationAsync({
        content: {
          title: `Project in ${offset} day${offset === 1 ? '' : 's'}`,
          body: project.title,
          sound: options.playSound ? options.sound ?? 'default' : undefined,
          data: { projectId: project.id, type: 'projectReminder' },
        },
        trigger: triggerDate,
      });
    }
  }
}

