// "People are online" notifications (phones only). The user turns them on (Home card or Profile switch);
// the phone's Expo push token goes to our server, which sends at most one alert a day and never while
// the user is in the app. Turning the switch off tells the server; signing out removes the token.
import { Platform } from 'react-native';
import Constants from 'expo-constants';
import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import { api } from './api';
import { prefs } from './storage';

export const ONLINE_ALERTS_PREF = 'online_alerts'; // 'on' | 'off' | missing = not asked yet
const TOKEN_PREF = 'push_token';

export const pushSupported = Platform.OS !== 'web' && Device.isDevice;

// While the app is open, don't show the banner: the user can already see who's online.
Notifications.setNotificationHandler({
  handleNotification: async () => ({ shouldShowBanner: false, shouldShowList: false, shouldPlaySound: false, shouldSetBadge: false }),
});

async function getToken(ask: boolean): Promise<string | null> {
  if (!pushSupported) return null;
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('online', {
      // eslint-disable-next-line import/namespace -- re-exported enum the plugin can't see
      name: 'People online', importance: Notifications.AndroidImportance.DEFAULT,
      description: 'When lots of people are online (at most once a day)',
    });
  }
  let { status } = await Notifications.getPermissionsAsync();
  if (status !== 'granted' && ask) status = (await Notifications.requestPermissionsAsync()).status;
  if (status !== 'granted') return null;
  const projectId = Constants.expoConfig?.extra?.eas?.projectId;
  const { data } = await Notifications.getExpoPushTokenAsync({ projectId });
  await prefs.set(TOKEN_PREF, data);
  return data;
}

async function save(token: string, on: boolean) {
  await api('/me/push', { method: 'PUT', body: { token, platform: Platform.OS, online_alerts: on } });
}

/** Ask for permission and turn alerts on. Returns false if the user said no (or the phone can't). */
export async function turnOnOnlineAlerts(): Promise<boolean> {
  try {
    const token = await getToken(true);
    if (!token) { await prefs.set(ONLINE_ALERTS_PREF, 'off'); return false; }
    await save(token, true);
    await prefs.set(ONLINE_ALERTS_PREF, 'on');
    return true;
  } catch {
    return false;
  }
}

export async function turnOffOnlineAlerts(): Promise<void> {
  await prefs.set(ONLINE_ALERTS_PREF, 'off');
  const token = await prefs.get<string | null>(TOKEN_PREF, null);
  if (token) { try { await save(token, false); } catch { /* the server retries on next sync */ } }
}

/** After sign-in / app start: re-send the token (it can change, or another account may have signed in). */
export async function syncPush(): Promise<void> {
  try {
    const pref = await prefs.get<string | null>(ONLINE_ALERTS_PREF, null);
    if (pref === null) return;
    const token = await getToken(false);
    if (token) await save(token, pref === 'on');
  } catch { /* offline or no permission: nothing to do */ }
}

/** Before signing out: this phone should stop getting this account's notifications. */
export async function forgetPushToken(): Promise<void> {
  const token = await prefs.get<string | null>(TOKEN_PREF, null);
  if (token) { try { await api('/me/push/remove', { method: 'POST', body: { token } }); } catch { /* ignore */ } }
}
