// Browsers don't get "people are online" notifications.
export const ONLINE_ALERTS_PREF = 'online_alerts';
export const pushSupported = false;
export async function turnOnOnlineAlerts(): Promise<boolean> { return false; }
export async function turnOffOnlineAlerts(): Promise<void> {}
export async function syncPush(): Promise<void> {}
export async function forgetPushToken(): Promise<void> {}
