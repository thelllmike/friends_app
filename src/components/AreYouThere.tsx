// "Are you there?" card shown when the show-your-face rule ends a chat (see call/face.shared.ts): a wrong
// and a right example, a short reason, and an OK button that counts down before you can search again.
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Check, X } from 'lucide-react-native';
import { Button } from './ui';
import { colors, font } from '@/lib/theme';

const W = 132;
const H = 96;

function Example({ good }: { good: boolean }) {
  const tone = good ? colors.success : colors.danger;
  return (
    <View style={{ alignItems: 'center' }}>
      <View style={[styles.tile, { borderColor: tone }]}>
        {good ? (
          <>
            <LinearGradient colors={['#FFE6D2', '#F29A62']} style={StyleSheet.absoluteFill} />
            {/* a person in frame: head and shoulders */}
            <View style={[styles.head, { backgroundColor: '#FFF4EC' }]} />
            <View style={[styles.shoulders, { backgroundColor: '#FFF4EC' }]} />
          </>
        ) : (
          <>
            <LinearGradient colors={['#3A2E28', '#0E0A08']} style={StyleSheet.absoluteFill} />
            {/* an empty, dark room: a picture on the wall, no one in frame */}
            <View style={styles.wallPicture} />
            <View style={styles.floor} />
          </>
        )}
      </View>
      <View style={[styles.badge, { borderColor: tone }]}>
        {good ? <Check size={18} color={tone} strokeWidth={3} /> : <X size={18} color={tone} strokeWidth={3} />}
      </View>
    </View>
  );
}

export function AreYouThere({ secondsLeft, onOk, onHome }: { secondsLeft: number; onOk: () => void; onHome: () => void }) {
  const ready = secondsLeft <= 0;
  return (
    <View style={[StyleSheet.absoluteFill, styles.scrim]} accessibilityViewIsModal>
      <View style={styles.card} accessibilityLiveRegion="polite">
        <View style={styles.examples}>
          <Example good={false} />
          <Example good />
        </View>
        <Text style={styles.title} accessibilityRole="header">Are you there?</Text>
        <Text style={styles.text}>
          People on Friends want to see who they’re talking to. Show your face in the camera so the other person can see you.
        </Text>
        <Button testID="face-ok" title={ready ? 'OK' : `OK (${secondsLeft})`} disabled={!ready} onPress={onOk}
          style={{ alignSelf: 'stretch', marginTop: 22 }} />
        <Text style={styles.home} onPress={onHome} accessibilityRole="button">Back to home</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  scrim: { backgroundColor: colors.scrim, alignItems: 'center', justifyContent: 'center', padding: 20 },
  card: { backgroundColor: '#fff', borderRadius: 24, paddingHorizontal: 24, paddingTop: 26, paddingBottom: 18, width: '100%', maxWidth: 460, alignItems: 'center' },
  examples: { flexDirection: 'row', gap: 28, marginBottom: 6 },
  tile: { width: W, height: H, borderRadius: 10, borderWidth: 3, overflow: 'hidden' },
  head: { position: 'absolute', top: H * 0.16, alignSelf: 'center', width: H * 0.38, height: H * 0.44, borderRadius: H * 0.22 },
  shoulders: { position: 'absolute', bottom: -H * 0.2, alignSelf: 'center', width: W * 0.62, height: H * 0.48, borderRadius: W },
  wallPicture: { position: 'absolute', top: H * 0.3, left: W * 0.42, width: W * 0.2, height: H * 0.2, borderWidth: 2, borderColor: 'rgba(255,255,255,0.35)', backgroundColor: 'rgba(255,255,255,0.08)' },
  floor: { position: 'absolute', left: 0, right: 0, bottom: 0, height: H * 0.22, backgroundColor: 'rgba(0,0,0,0.35)' },
  badge: { marginTop: -16, width: 32, height: 32, borderRadius: 16, borderWidth: 3, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center' },
  title: { color: colors.accent, fontFamily: font.display, fontSize: 24, textAlign: 'center', marginTop: 14 },
  text: { color: colors.muted, fontFamily: font.body, fontSize: 15, lineHeight: 22, textAlign: 'center', marginTop: 8 },
  home: { color: colors.muted, fontFamily: font.semi, fontSize: 14, marginTop: 14, padding: 6 },
});
