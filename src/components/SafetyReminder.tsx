// Shown at the top of every call chat: the rules note (with a link to the Terms) and a "Safety reminder"
// link that opens a card of safety tips.
import React from 'react';
import { Linking, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Flag, OctagonAlert, TriangleAlert } from 'lucide-react-native';
import { Button } from './ui';
import { TERMS_URL } from '@/lib/consent';
import { colors, font } from '@/lib/theme';

const TIPS = [
  'Someone may not be who they say they are, and may use photos of other people.',
  'Never send money to someone you haven’t met in person, whatever the reason (tickets, travel, “help”).',
  'Don’t send intimate photos or videos to strangers. They can be used to blackmail you.',
  'Keep your personal details to yourself: phone number, address, documents, workplace.',
  'Be careful if someone wants to move to another app. It’s safer to keep chatting here.',
];

/** First item of the call chat: rules, ban warning, face reminder, and the safety reminder link. */
export function ChatRulesNote({ onSafety }: { onSafety: () => void }) {
  return (
    <View style={styles.note} accessibilityRole="summary">
      <Text style={styles.noteText}>
        By chatting on Friends, you agree to our{' '}
        <Text style={styles.link} onPress={() => Linking.openURL(TERMS_URL)} accessibilityRole="link">rules</Text>.
        People who break them are banned. Please keep your face visible in the camera.
      </Text>
      <View style={styles.noteRow}>
        <TriangleAlert size={15} color={colors.warning} />
        <Text style={styles.link} onPress={onSafety} accessibilityRole="button">Safety reminder</Text>
      </View>
    </View>
  );
}

/** Safety tips card, over the whole call screen. */
export function SafetyReminderCard({ onClose }: { onClose: () => void }) {
  return (
    <View style={[StyleSheet.absoluteFill, styles.scrim]} accessibilityViewIsModal>
      <View style={styles.card}>
        <View style={styles.titleRow}>
          <OctagonAlert size={28} color={colors.accent} />
          <Text style={styles.title} accessibilityRole="header">Safety reminder</Text>
        </View>
        <ScrollView style={{ alignSelf: 'stretch' }} contentContainerStyle={{ gap: 12 }}>
          {TIPS.map((t) => (
            <View key={t} style={styles.tip}><Text style={styles.dot}>•</Text><Text style={styles.tipText}>{t}</Text></View>
          ))}
          <View style={styles.tip}>
            <Text style={styles.dot}>•</Text>
            <Text style={styles.tipText}>Report anyone suspicious with the Report button <Flag size={14} color={colors.text} /></Text>
          </View>
        </ScrollView>
        <Text style={styles.end}>Stay safe and have fun! 😊</Text>
        <Button testID="safety-ok" title="OK" onPress={onClose} style={{ alignSelf: 'stretch', marginTop: 18 }} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  note: { backgroundColor: 'rgba(255,255,255,0.94)', borderRadius: 16, borderTopLeftRadius: 4, paddingHorizontal: 14, paddingVertical: 10, gap: 6, maxWidth: 520, alignSelf: 'flex-start' },
  noteText: { color: colors.text, fontFamily: font.body, fontSize: 13.5, lineHeight: 19 },
  noteRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  link: { color: colors.accent, fontFamily: font.semi, textDecorationLine: 'underline' },
  scrim: { backgroundColor: colors.scrim, alignItems: 'center', justifyContent: 'center', padding: 20 },
  card: { backgroundColor: '#fff', borderRadius: 24, paddingHorizontal: 24, paddingTop: 24, paddingBottom: 18, width: '100%', maxWidth: 520, maxHeight: '90%', alignItems: 'center' },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 18 },
  title: { color: colors.accent, fontFamily: font.display, fontSize: 24 },
  tip: { flexDirection: 'row', gap: 10 },
  dot: { color: colors.muted, fontSize: 16, lineHeight: 21 },
  tipText: { flex: 1, color: colors.text, fontFamily: font.body, fontSize: 15, lineHeight: 21 },
  end: { color: colors.text, fontFamily: font.medium, fontSize: 15, marginTop: 18 },
});
