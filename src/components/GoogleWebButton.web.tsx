// Web: Google's own "Sign in with Google" button (Google Identity Services).
// Until the 18+ / Terms boxes are ticked, a transparent cover catches the click and shows the consent error instead.
import React, { useEffect, useRef } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';
import { renderGoogleButton } from '@/lib/signin';
import { colors } from '@/lib/theme';

export function GoogleWebButton({ ready, busy, onBlocked, onToken, onError }: {
  ready: boolean; busy: boolean; onBlocked: () => void; onToken: (idToken: string) => void; onError: (e: unknown) => void;
}) {
  const box = useRef<any>(null);
  const tokenRef = useRef(onToken);
  const errRef = useRef(onError);
  useEffect(() => { tokenRef.current = onToken; errRef.current = onError; }, [onToken, onError]);

  useEffect(() => {
    const el = box.current as HTMLElement | null;
    if (el) renderGoogleButton(el, (t) => tokenRef.current(t)).catch((e) => errRef.current(e));
  }, []);

  return (
    <View style={styles.wrap}>
      <View ref={box} style={[styles.box, busy && { opacity: 0.4 }]} />
      {busy ? <View style={styles.cover}><ActivityIndicator color={colors.accent} /></View> : null}
      {!ready && !busy ? (
        <Pressable style={styles.cover} onPress={onBlocked} accessibilityRole="button" accessibilityLabel="Continue with Google" />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { width: '100%', minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  box: { width: '100%', maxWidth: 400, minHeight: 44, alignItems: 'center' },
  cover: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
});
