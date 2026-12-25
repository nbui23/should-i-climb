import { File, Paths } from 'expo-file-system';
import * as Notifications from 'expo-notifications';
import Storage from 'expo-sqlite/kv-store';
import type { TestKind } from './db.ts';
import { profileExpiry } from './expiry.ts';

const DAY_MS = 24 * 60 * 60 * 1000;

export const settings = {
  get reminder(): { hour: number; minute: number } {
    const [hour, minute] = (Storage.getItemSync('reminder') ?? '7:0').split(':').map(Number);
    return { hour, minute };
  },
  set reminder({ hour, minute }) {
    Storage.setItemSync('reminder', `${hour}:${minute}`);
  },
  get testKind(): TestKind {
    return Storage.getItemSync('testKind') === 'tindeq_kg' ? 'tindeq_kg' : 'hang_s';
  },
  set testKind(kind) {
    Storage.setItemSync('testKind', kind);
  },
  get lastExport(): number | null {
    return Number(Storage.getItemSync('lastExport')) || null;
  },
  set lastExport(at) {
    Storage.setItemSync('lastExport', String(at));
  },
};

// Xcode can reuse an older profile, so the build date does not tell when the build expires.
const profile = new File(Paths.bundle, 'embedded.mobileprovision');
/** When this build stops opening, or null in Expo Go and the simulator, which have no profile. */
export const expiresAt = profile.exists ? profileExpiry(profile.bytesSync()) : null;

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: false,
    shouldSetBadge: false,
  }),
});

/** Schedules both reminders. The fixed identifiers replace the earlier ones. Returns false if iOS refuses. */
export async function syncReminders(): Promise<boolean> {
  const { granted, ios } = await Notifications.requestPermissionsAsync();
  if (!granted && ios?.status !== Notifications.IosAuthorizationStatus.PROVISIONAL) return false;

  await Notifications.scheduleNotificationAsync({
    identifier: 'checkin',
    content: { title: 'Should I climb?', body: 'Check in on your fingers. It takes 30 seconds.', data: { open: 'check-in' } },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.DAILY, ...settings.reminder },
  });

  const rebuildAt = expiresAt && expiresAt - DAY_MS;
  if (rebuildAt && rebuildAt > Date.now()) {
    await Notifications.scheduleNotificationAsync({
      identifier: 'rebuild',
      content: { title: 'Rebuild tonight', body: 'This build expires tomorrow. Run npm run phone on your Mac.' },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: rebuildAt },
    });
  }
  return true;
}
