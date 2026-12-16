import React from 'react';
import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { font } from '@/lib/theme';

// Set these once the apps are live (mobile/.env.production). Until then the badges say "Coming soon".
const APP_STORE_URL = process.env.EXPO_PUBLIC_APP_STORE_URL || '';
const PLAY_STORE_URL = process.env.EXPO_PUBLIC_PLAY_STORE_URL || '';

function AppleGlyph() {
  return (
    <Svg width={22} height={26} viewBox="0 0 22 26">
      <Path fill="#fff" d="M15.2 0c.2 1.5-.4 3-1.3 4-.9 1.1-2.3 1.9-3.7 1.8-.2-1.4.5-2.9 1.3-3.8C12.5.9 14 .1 15.2 0zM19.6 8.8c-.2.1-2.6 1.5-2.6 4.5 0 3.5 3.1 4.7 3.1 4.7s-.5 1.6-1.6 3.2c-1 1.4-2 2.8-3.6 2.8s-2-.9-3.8-.9c-1.8 0-2.3.9-3.8.9-1.5.1-2.7-1.5-3.7-2.9C1.6 18.2 0 13.8 1.8 10.7c.9-1.6 2.5-2.6 4.2-2.6 1.6 0 2.6 1 3.9 1 1.3 0 2-1 3.9-1 1.4 0 2.9.7 3.9 1.9 0 0 1.8-.1 1.9-1.2z" />
    </Svg>
  );
}

function PlayGlyph() {
  return (
    <Svg width={22} height={24} viewBox="0 0 22 24">
      <Path fill="#00D7FE" d="M1 .6 12.4 12 1 23.4c-.4-.2-.6-.7-.6-1.2V1.8C.4 1.3.6.8 1 .6z" />
      <Path fill="#FFCE00" d="M16.2 15.8 12.4 12l3.8-3.8 4.4 2.5c1.2.7 1.2 1.9 0 2.6l-4.4 2.5z" />
      <Path fill="#FF3A44" d="M16.2 15.8 12.4 12 1 23.4c.4.4 1.1.5 1.9 0l13.3-7.6z" />
      <Path fill="#00F076" d="M16.2 8.2 2.9.6C2.1.1 1.4.2 1 .6L12.4 12l3.8-3.8z" />
    </Svg>
  );
}

function Badge({ url, glyph, small, big, label }: { url: string; glyph: React.ReactNode; small: string; big: string; label: string }) {
  const live = !!url;
  return (
    <Pressable onPress={live ? () => Linking.openURL(url) : undefined} disabled={!live}
      accessibilityRole={live ? 'link' : 'text'} accessibilityLabel={live ? label : `${label}, coming soon`}
      style={({ pressed }) => [styles.badge, pressed && { opacity: 0.85 }]}>
      {glyph}
      <View>
        <Text style={styles.small}>{live ? small : 'Coming soon to'}</Text>
        <Text style={styles.big}>{big}</Text>
      </View>
    </Pressable>
  );
}

/** "Download on the App Store" / "Get it on Google Play". Web only: inside the iOS app Apple doesn't allow
 * pointing people to other platforms' stores. */
export function StoreBadges() {
  return (
    <View style={styles.row}>
      <Badge url={APP_STORE_URL} glyph={<AppleGlyph />} small="Download on the" big="App Store" label="Download on the App Store" />
      <Badge url={PLAY_STORE_URL} glyph={<PlayGlyph />} small="GET IT ON" big="Google Play" label="Get it on Google Play" />
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, justifyContent: 'center' },
  badge: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: '#000', borderRadius: 10, borderWidth: 1, borderColor: 'rgba(255,255,255,0.45)', paddingHorizontal: 14, height: 48, minWidth: 156 },
  small: { color: '#fff', fontFamily: font.medium, fontSize: 10, letterSpacing: 0.2 },
  big: { color: '#fff', fontFamily: font.semi, fontSize: 18, lineHeight: 21 },
});
