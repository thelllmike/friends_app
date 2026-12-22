// "Install the app" banner for the web version on phones (installable web app / PWA; manifest + service worker
// are in public/). Android: Chrome's own install prompt (caught early in public/index.html). iOS can't be
// prompted from a page, so it shows the "Share > Add to Home Screen" steps. Hidden on computers, once the app
// is installed (it then opens full screen), during calls, and for two weeks after the person closes it.
import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { usePathname } from 'expo-router';
import { EllipsisVertical, Share, SquarePlus, X } from 'lucide-react-native';
import { Sheet } from '@/components/Sheet';
import { Button, LogoMark } from '@/components/ui';
import { colors, font } from '@/lib/theme';

type InstallPromptEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }> };
type Win = Window & { __installPrompt?: InstallPromptEvent | null };

const DISMISS_KEY = 'friends.installBannerClosedAt';
const DISMISS_MS = 14 * 24 * 60 * 60 * 1000;

function device(): 'ios' | 'android' | null {
  const ua = navigator.userAgent;
  if (/iPhone|iPad|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)) return 'ios';
  if (/Android/.test(ua)) return 'android';
  return null;
}

function installed() {
  return window.matchMedia?.('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;
}

// Instagram, Facebook, TikTok… open links in their own browser, which can't install web apps.
function inAppBrowser() {
  return /FBAN|FBAV|Instagram|Line\/|TikTok|musical_ly|Snapchat|Twitter/i.test(navigator.userAgent);
}

function recentlyClosed() {
  try { return Date.now() - Number(localStorage.getItem(DISMISS_KEY) || 0) < DISMISS_MS; } catch { return false; }
}

export function InstallBanner() {
  const pathname = usePathname();
  const [os] = useState(device);
  const [show, setShow] = useState(() => !!os && !installed() && !recentlyClosed());
  const [prompt, setPrompt] = useState<InstallPromptEvent | null>(() => (window as Win).__installPrompt ?? null);
  const [help, setHelp] = useState(false);

  useEffect(() => {
    const onPrompt = (e: Event) => { e.preventDefault(); (window as Win).__installPrompt = e as InstallPromptEvent; setPrompt(e as InstallPromptEvent); };
    const onInstalled = () => { (window as Win).__installPrompt = null; setShow(false); };
    window.addEventListener('beforeinstallprompt', onPrompt);
    window.addEventListener('appinstalled', onInstalled);
    return () => { window.removeEventListener('beforeinstallprompt', onPrompt); window.removeEventListener('appinstalled', onInstalled); };
  }, []);

  if (!show || !os || pathname.startsWith('/call')) return null;

  const close = () => {
    try { localStorage.setItem(DISMISS_KEY, String(Date.now())); } catch { /* private mode */ }
    setShow(false);
  };

  const install = async () => {
    if (!prompt) { setHelp(true); return; }
    await prompt.prompt();
    const { outcome } = await prompt.userChoice;
    (window as Win).__installPrompt = null; // a prompt can only be used once
    setPrompt(null);
    if (outcome === 'accepted') setShow(false);
  };

  return (
    <>
      <View style={styles.bar} accessibilityRole="summary">
        <LogoMark size={40} />
        <View style={{ flex: 1 }}>
          <Text style={styles.title}>Get the Friends app</Text>
          <Text style={styles.sub} numberOfLines={2}>Add it to your home screen. Free, opens full screen.</Text>
        </View>
        <Button title="Install" small onPress={install} style={{ minWidth: 92 }} />
        <Pressable onPress={close} hitSlop={10} accessibilityRole="button" accessibilityLabel="Close" style={styles.close}>
          <X size={18} color={colors.muted} />
        </Pressable>
      </View>

      <Sheet visible={help} onClose={() => setHelp(false)}>
        <Text style={styles.sheetTitle}>Install Friends</Text>
        {inAppBrowser() ? (
          <Text style={styles.step}>
            This app&apos;s built-in browser can&apos;t install apps. Open <Text style={styles.bold}>friendstv.tech</Text> in{' '}
            {os === 'ios' ? 'Safari' : 'Chrome'} (use the menu: &quot;Open in browser&quot;), then tap Install again.
          </Text>
        ) : os === 'ios' ? (
          <>
            <Step n={1} icon={<Share size={20} color={colors.accent} />}>
              Tap the <Text style={styles.bold}>Share</Text> button (Safari: bottom bar; Chrome: top right).
            </Step>
            <Step n={2} icon={<SquarePlus size={20} color={colors.accent} />}>
              Scroll down, tap <Text style={styles.bold}>Add to Home Screen</Text>, then <Text style={styles.bold}>Add</Text>.
            </Step>
          </>
        ) : (
          <>
            <Step n={1} icon={<EllipsisVertical size={20} color={colors.accent} />}>
              Tap the <Text style={styles.bold}>menu</Text> (three dots) at the top right of Chrome.
            </Step>
            <Step n={2} icon={<SquarePlus size={20} color={colors.accent} />}>
              Tap <Text style={styles.bold}>Install app</Text> or <Text style={styles.bold}>Add to Home screen</Text>.
            </Step>
          </>
        )}
        <Text style={styles.note}>Friends then opens from its icon on your home screen, full screen like any app.</Text>
        <Button title="Got it" kind="secondary" onPress={() => setHelp(false)} style={{ marginTop: 8 }} />
      </Sheet>
    </>
  );
}

function Step({ n, icon, children }: { n: number; icon: React.ReactNode; children: React.ReactNode }) {
  return (
    <View style={styles.stepRow}>
      <View style={styles.stepIcon}>{icon}</View>
      <Text style={styles.step}><Text style={styles.bold}>{n}. </Text>{children}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row', alignItems: 'center', gap: 10, paddingLeft: 12, paddingRight: 8, paddingVertical: 8,
    backgroundColor: colors.surface, borderBottomWidth: 1, borderBottomColor: colors.border,
  },
  title: { fontFamily: font.semi, fontSize: 14, color: colors.text },
  sub: { fontFamily: font.body, fontSize: 12, lineHeight: 16, color: colors.muted },
  close: { width: 28, height: 28, alignItems: 'center', justifyContent: 'center' },
  sheetTitle: { fontFamily: font.display, fontSize: 22, color: colors.text, marginBottom: 16 },
  stepRow: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 14 },
  stepIcon: { width: 40, height: 40, borderRadius: 12, backgroundColor: colors.accentSoft, alignItems: 'center', justifyContent: 'center' },
  step: { flex: 1, fontFamily: font.body, fontSize: 15, lineHeight: 22, color: colors.text },
  bold: { fontFamily: font.semi },
  note: { fontFamily: font.body, fontSize: 13, lineHeight: 18, color: colors.muted, marginTop: 4, marginBottom: 8 },
});
