// Web build: Google sign-in through Google Identity Services (the official "Sign in with Google" button).
// The button hands back a Google ID token, which the backend verifies exactly like the one from the native SDK.
// Apple sign-in stays iOS-only.
const WEB_CLIENT_ID = process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID;
const GSI_SRC = 'https://accounts.google.com/gsi/client';

export const googleAvailable = !!WEB_CLIENT_ID;
export const appleSupportedPlatform = false;
export class Cancelled extends Error {}
export async function appleAvailable() { return false; }

let gsi: Promise<any> | null = null;
function loadGsi(): Promise<any> {
  const w = window as any;
  if (w.google?.accounts?.id) return Promise.resolve(w.google);
  if (!gsi) {
    gsi = new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = GSI_SRC; s.async = true; s.defer = true;
      s.onload = () => (w.google?.accounts?.id ? resolve(w.google) : reject(new Error('Google sign-in failed to load')));
      s.onerror = () => { gsi = null; reject(new Error('Google sign-in failed to load. Check your connection.')); };
      document.head.appendChild(s);
    });
  }
  return gsi;
}

// The latest credential callback; GIS is initialized once per page, so route its callback through here.
let onCredential: ((token: string) => void) | null = null;
let initialized = false;

/** Draws Google's button inside `el`; `onToken` gets the ID token after the user picks an account. */
export async function renderGoogleButton(el: HTMLElement, onToken: (idToken: string) => void): Promise<void> {
  if (!WEB_CLIENT_ID) throw new Error('Google sign-in is not set up yet (EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID).');
  const google = await loadGsi();
  onCredential = onToken;
  if (!initialized) {
    google.accounts.id.initialize({
      client_id: WEB_CLIENT_ID,
      callback: (res: { credential?: string }) => { if (res.credential) onCredential?.(res.credential); },
      ux_mode: 'popup',
      auto_select: false,
      cancel_on_tap_outside: true,
    });
    initialized = true;
  }
  el.innerHTML = '';
  const width = Math.max(200, Math.min(400, Math.floor(el.getBoundingClientRect().width) || 320));
  google.accounts.id.renderButton(el, {
    type: 'standard', theme: 'outline', size: 'large', text: 'continue_with', shape: 'pill', logo_alignment: 'center', width,
  });
}

// On the web the login screen uses Google's rendered button (renderGoogleButton) instead of this call.
export async function googleIdToken(): Promise<string> { throw new Error('Use the Google button to sign in on the web.'); }

export async function googleSignOut() {
  try { (window as any).google?.accounts?.id?.disableAutoSelect(); } catch { /* ignore */ }
}

export async function appleCredential(): Promise<{ identityToken: string; displayName: string | null }> {
  throw new Error('Sign in with Apple is available in the iOS app.');
}
