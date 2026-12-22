// "People are online" notifications in browsers and the installed web app (web push). Same interface as
// push.ts: the Home card and the Profile switch turn them on; the browser's push subscription goes to our
// server (PUT /me/push, platform "web"), which sends through the browser's push service. public/sw.js shows
// them. iPhone/iPad: only once Friends is added to the Home Screen (iOS 16.4+); Safari tabs have no PushManager,
// so the card and switch stay hidden there.
import { api } from './api';
import { prefs } from './storage';

export const ONLINE_ALERTS_PREF = 'online_alerts'; // 'on' | 'off' | missing = not asked yet
const TOKEN_PREF = 'web_push_token';

export const pushSupported = typeof window !== 'undefined' && 'serviceWorker' in navigator && 'PushManager' in window
  && 'Notification' in window;

function keyBytes(base64url: string): Uint8Array<ArrayBuffer> {
  const b64 = (base64url + '='.repeat((4 - (base64url.length % 4)) % 4)).replace(/-/g, '+').replace(/_/g, '/');
  const raw = atob(b64);
  const out = new Uint8Array(new ArrayBuffer(raw.length));
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}

async function subscription(create: boolean): Promise<PushSubscription | null> {
  if (!pushSupported || Notification.permission !== 'granted') return null;
  const reg = await navigator.serviceWorker.ready;
  const existing = await reg.pushManager.getSubscription();
  if (existing || !create) return existing;
  const { key } = await api<{ key: string | null }>('/push/web-key', { auth: false });
  if (!key) return null; // web push isn't set up on the server
  return reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(key) });
}

async function save(sub: PushSubscription, on: boolean) {
  const r = await api<{ token?: string }>('/me/push', { method: 'PUT', body: { platform: 'web', subscription: sub.toJSON(), online_alerts: on } });
  if (r?.token) await prefs.set(TOKEN_PREF, r.token);
}

/** Ask for permission and turn alerts on. Returns false if the user said no (or the browser can't). */
export async function turnOnOnlineAlerts(): Promise<boolean> {
  try {
    if (!pushSupported) return false;
    // Ask first, straight from the tap: Safari only shows the prompt for a user gesture.
    const permission = Notification.permission === 'default' ? await Notification.requestPermission() : Notification.permission;
    if (permission !== 'granted') { await prefs.set(ONLINE_ALERTS_PREF, 'off'); return false; }
    const sub = await subscription(true);
    if (!sub) return false;
    await save(sub, true);
    await prefs.set(ONLINE_ALERTS_PREF, 'on');
    return true;
  } catch {
    return false;
  }
}

export async function turnOffOnlineAlerts(): Promise<void> {
  await prefs.set(ONLINE_ALERTS_PREF, 'off');
  try {
    const sub = await subscription(false);
    if (sub) await save(sub, false);
  } catch { /* the server catches up on the next sync */ }
}

/** After sign-in / app start: re-send the subscription (it can change, or another account may have signed in). */
export async function syncPush(): Promise<void> {
  try {
    const pref = await prefs.get<string | null>(ONLINE_ALERTS_PREF, null);
    if (pref === null) return;
    const sub = await subscription(pref === 'on');
    if (sub) await save(sub, pref === 'on');
  } catch { /* offline or no permission: nothing to do */ }
}

/** Before signing out: this browser should stop getting this account's notifications. */
export async function forgetPushToken(): Promise<void> {
  const token = await prefs.get<string | null>(TOKEN_PREF, null);
  if (token) { try { await api('/me/push/remove', { method: 'POST', body: { token } }); } catch { /* ignore */ } }
}
