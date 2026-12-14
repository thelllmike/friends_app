// PayPal checkout is web-only; the Android/iOS apps buy through Google Play / the App Store.
export async function paypalAvailable(): Promise<boolean> { return false; }

export function PayPalButtons(_: { plan: string | null; onPaid: () => void; onError: (message: string) => void }) {
  return null;
}
