import React, { useEffect, useState } from 'react';
import { AccessibilityInfo, Image, StyleSheet, View } from 'react-native';

// Old-TV "no signal" snow: four pre-drawn noise frames, swapped ~14 times a second. Same on web, iOS and
// Android, and nearly free to run. Stands still when the user asked for reduced motion.
const FRAMES = [
  require('../../assets/tv-static-0.png'),
  require('../../assets/tv-static-1.png'),
  require('../../assets/tv-static-2.png'),
  require('../../assets/tv-static-3.png'),
];
const FRAME_MS = 70;

export function OldTv({ dim = 0.35 }: { dim?: number }) {
  const [i, setI] = useState(0);
  const [still, setStill] = useState(false);
  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled().then(setStill).catch(() => {});
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', setStill);
    return () => sub.remove();
  }, []);
  useEffect(() => {
    if (still) return;
    const t = setInterval(() => setI((x) => (x + 1 + Math.floor(Math.random() * 2)) % FRAMES.length), FRAME_MS);
    return () => clearInterval(t);
  }, [still]);
  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.root]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {FRAMES.map((src, n) => (
        // all frames stay mounted (no reload flicker); only the current one is visible
        <Image key={n} source={src} resizeMode="cover" fadeDuration={0} style={[StyleSheet.absoluteFill, { width: '100%', height: '100%', opacity: n === i ? 1 : 0 }]} />
      ))}
      <View style={[StyleSheet.absoluteFill, { backgroundColor: `rgba(18,10,6,${dim})` }]} />
    </View>
  );
}

const styles = StyleSheet.create({ root: { backgroundColor: '#1F130C', overflow: 'hidden' } });
