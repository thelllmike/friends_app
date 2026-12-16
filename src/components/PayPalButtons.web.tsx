// Web: PayPal's checkout buttons for the selected Premium plan.
// The server creates the order (price comes from our plans table) and captures it after approval.
import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { api } from '@/lib/api';
import { colors } from '@/lib/theme';

type Config = { client_id: string | null; env: string };
let sdk: Promise<any> | null = null;

function loadSdk(clientId: string): Promise<any> {
  const w = window as any;
  if (w.paypal?.Buttons) return Promise.resolve(w.paypal);
  if (!sdk) {
    sdk = new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = `https://www.paypal.com/sdk/js?client-id=${encodeURIComponent(clientId)}&currency=USD&intent=capture&components=buttons`;
      s.async = true;
      s.onload = () => (w.paypal?.Buttons ? resolve(w.paypal) : reject(new Error('PayPal failed to load')));
      s.onerror = () => { sdk = null; reject(new Error('PayPal failed to load. Check your connection.')); };
      document.head.appendChild(s);
    });
  }
  return sdk;
}

export async function paypalAvailable(): Promise<boolean> {
  try { return !!(await api<Config>('/premium/paypal/config', { auth: false })).client_id; } catch { return false; }
}

export function PayPalButtons({ plan, onPaid, onError }: {
  plan: string | null; onPaid: () => void; onError: (message: string) => void;
}) {
  const box = useRef<any>(null);
  const planRef = useRef(plan);
  const cb = useRef({ onPaid, onError });
  const [loading, setLoading] = useState(true);
  useEffect(() => { planRef.current = plan; cb.current = { onPaid, onError }; }, [plan, onPaid, onError]);

  useEffect(() => {
    let buttons: any = null;
    let gone = false;
    (async () => {
      try {
        const cfg = await api<Config>('/premium/paypal/config', { auth: false });
        if (!cfg.client_id) throw new Error('PayPal is not set up yet.');
        const paypal = await loadSdk(cfg.client_id);
        if (gone || !box.current) return;
        buttons = paypal.Buttons({
          style: { layout: 'vertical', shape: 'pill', label: 'pay', height: 48 },
          createOrder: async () => {
            if (!planRef.current) throw new Error('Choose a plan first');
            const r = await api<{ order_id: string }>('/premium/paypal/order', { method: 'POST', body: { plan: planRef.current } });
            return r.order_id;
          },
          onApprove: async (data: { orderID: string }) => {
            try {
              await api('/premium/paypal/capture', { method: 'POST', body: { order_id: data.orderID } });
              cb.current.onPaid();
            } catch (e: any) { cb.current.onError(e?.message || 'Payment failed'); }
          },
          onError: (e: any) => cb.current.onError(e?.message || 'PayPal had a problem. Please try again.'),
        });
        await buttons.render(box.current);
      } catch (e: any) {
        if (!gone) cb.current.onError(e?.message || 'PayPal failed to load');
      } finally { if (!gone) setLoading(false); }
    })();
    return () => { gone = true; try { buttons?.close?.(); } catch { /* ignore */ } };
  }, []);

  return (
    <View style={{ width: '100%', maxWidth: 440, alignSelf: 'center', minHeight: 50 }}>
      {loading ? <ActivityIndicator color={colors.accent} style={{ marginVertical: 12 }} /> : null}
      <View ref={box} />
    </View>
  );
}
