import React from 'react';
import { StyleSheet, View } from 'react-native';

/** Native: a plain dark screen (the static effect is web-only). */
export function OldTv() {
  return <View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: '#0B1630' }]} />;
}
