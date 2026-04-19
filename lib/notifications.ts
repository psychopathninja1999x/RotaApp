import * as Notifications from 'expo-notifications';
import { SchedulableTriggerInputTypes } from 'expo-notifications';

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

// -------- Project reminders (3, 2, 1 days before) --------

const PROJECT_REMINDER_PREFIX = 'project-reminder-';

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

/** Cancel only project reminder notifications (keeps club dues, etc.). */
async function cancelProjectRemindersOnly(): Promise<void> {
  const scheduled = await Notifications.getAllScheduledNotificationsAsync();
  for (const req of scheduled) {
    if (req.identifier.startsWith(PROJECT_REMINDER_PREFIX)) {
      await Notifications.cancelScheduledNotificationAsync(req.identifier);
    }
  }
}

/** Schedule reminders 3, 2, and 1 day before each upcoming project. */
export async function scheduleProjectReminders(
  projects: ProjectLike[],
  options: NotificationOptions = {}
): Promise<void> {
  const granted = await initNotifications();
  if (!granted) return;

  await cancelProjectRemindersOnly();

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

      const identifier = `${PROJECT_REMINDER_PREFIX}${project.id}-${offset}`;
      await Notifications.scheduleNotificationAsync({
        identifier,
        content: {
          title: `Project in ${offset} day${offset === 1 ? '' : 's'}`,
          body: project.title,
          sound: options.playSound ? options.sound ?? 'default' : undefined,
          data: { projectId: project.id, type: 'projectReminder' },
        },
        trigger: {
          type: SchedulableTriggerInputTypes.DATE,
          date: triggerDate,
        },
      });
    }
  }
}

// -------- Club dues reminders (15th and 30th of each month) --------

const CLUB_DUES_15_ID = 'club-dues-15';
const CLUB_DUES_30_ID = 'club-dues-30';

/** Schedule club dues reminders on the 15th and 30th of every month at 9:00 AM. */
export async function scheduleClubDuesReminders(
  options: NotificationOptions = {}
): Promise<void> {
  const granted = await initNotifications();
  if (!granted) return;

  const sound = options.playSound !== false ? options.sound ?? 'default' : undefined;

  await Notifications.scheduleNotificationAsync({
    identifier: CLUB_DUES_15_ID,
    content: {
      title: 'Club Dues Reminder',
      body: "Don't forget to pay your club dues today!",
      sound,
      data: { type: 'clubDues' },
    },
    trigger: {
      type: SchedulableTriggerInputTypes.MONTHLY,
      day: 15,
      hour: 9,
      minute: 0,
    },
  });

  await Notifications.scheduleNotificationAsync({
    identifier: CLUB_DUES_30_ID,
    content: {
      title: 'Club Dues Reminder',
      body: "Don't forget to pay your club dues today!",
      sound,
      data: { type: 'clubDues' },
    },
    trigger: {
      type: SchedulableTriggerInputTypes.MONTHLY,
      day: 30,
      hour: 9,
      minute: 0,
    },
  });
}

// -------- Birthday notifications --------

const BIRTHDAY_NOTIFIED_KEY = 'rotaapp_birthday_notified_v1';

/** Check if there are birthdays today and send a notification if we haven't already. */
export async function checkAndNotifyBirthdays(
  options: NotificationOptions = {}
): Promise<void> {
  const granted = await initNotifications();
  if (!granted) return;

  const { getAllProfiles } = await import('@/lib/profile');
  const AsyncStorage = (await import('@react-native-async-storage/async-storage')).default;

  const today = new Date();
  const todayKey = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;

  try {
    const lastNotified = await AsyncStorage.getItem(BIRTHDAY_NOTIFIED_KEY);
    if (lastNotified === todayKey) return; // Already notified today
  } catch {
    return;
  }

  const profiles = await getAllProfiles();
  const month = today.getMonth();
  const day = today.getDate();

  const birthdayMembers = profiles.filter((p) => {
    if (p.dateOfBirthKey && p.dateOfBirthKey.length === 10) {
      const [, m, d] = p.dateOfBirthKey.split('-').map(Number);
      return m - 1 === month && d === day;
    }
    if (p.dateOfBirth) {
      const parsed = new Date(p.dateOfBirth);
      if (!Number.isNaN(parsed.getTime())) {
        return parsed.getMonth() === month && parsed.getDate() === day;
      }
    }
    return false;
  });

  if (birthdayMembers.length === 0) return;

  const names = birthdayMembers.map((p) => p.displayName || p.email || 'Member');
  const namesText =
    names.length === 1
      ? names[0]
      : names.length === 2
      ? `${names[0]} and ${names[1]}`
      : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;

  const playSound = options.playSound ?? true;
  const sound = playSound ? options.sound ?? 'default' : undefined;

  await sendLocalNotification(
    'Birthday Today! 🎂',
    `Wish ${namesText} a happy birthday!`,
    { playSound, sound }
  );

  try {
    await AsyncStorage.setItem(BIRTHDAY_NOTIFIED_KEY, todayKey);
  } catch {
    // Ignore storage errors
  }
}

