// Search keywords ("topics") on Home: type your own, or tap a trending/suggested one. People who share a
// keyword are matched first; without a shared one you're still matched with whoever is next.
import React, { useCallback, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { Flame, Hash, Plus, X } from 'lucide-react-native';
import { Chip, T } from '@/components/ui';
import { toast } from '@/components/Toast';
import { api } from '@/lib/api';
import { MAX_TOPICS, normalizeTopic, type TrendingTopics } from '@/lib/match';
import { colors, font } from '@/lib/theme';

export function TopicPicker({ value, onChange }: { value: string[]; onChange: (v: string[]) => void }) {
  const [draft, setDraft] = useState('');
  const [data, setData] = useState<TrendingTopics | null>(null);

  useFocusEffect(useCallback(() => {
    let alive = true;
    api<TrendingTopics>('/meta/trending-topics', { auth: false }).then((r) => alive && setData(r)).catch(() => {});
    return () => { alive = false; };
  }, []));

  const add = (raw: string) => {
    const t = normalizeTopic(raw);
    if (!t) { if (raw.trim()) toast('Use 2 to 24 letters or numbers', 'error'); return; }
    if (value.includes(t)) { setDraft(''); return; }
    if (value.length >= MAX_TOPICS) { toast(`You can pick up to ${MAX_TOPICS} keywords`, 'error'); return; }
    onChange([...value, t]);
    setDraft('');
  };
  const remove = (t: string) => onChange(value.filter((x) => x !== t));
  const toggle = (t: string) => (value.includes(t) ? remove(t) : add(t));

  const trending = data?.trending ?? [];
  const trendSet = new Set(trending.map((x) => x.topic));
  const suggested = (data?.suggested ?? []).filter((t) => !trendSet.has(t));

  return (
    <View>
      <T v="caption" style={{ marginBottom: 10 }}>Talk about</T>
      <View style={styles.inputRow}>
        <Hash size={18} color={colors.muted} />
        <TextInput testID="topic-input" value={draft} onChangeText={setDraft} placeholder="Add a keyword, e.g. streaming"
          placeholderTextColor="#9A9EBB" style={styles.input} maxLength={24} autoCapitalize="none" autoCorrect={false}
          returnKeyType="done" onSubmitEditing={() => add(draft)} blurOnSubmit={false} accessibilityLabel="Add a keyword" />
        {draft.trim() ? (
          <Pressable onPress={() => add(draft)} style={styles.addBtn} accessibilityRole="button" accessibilityLabel="Add keyword">
            <Plus size={18} color="#fff" />
          </Pressable>
        ) : null}
      </View>

      {value.length ? (
        <View style={styles.wrap}>
          {value.map((t) => (
            <Chip key={t} label={`#${t}`} selected onPress={() => remove(t)} icon={<X size={14} color={colors.accent} />} />
          ))}
        </View>
      ) : (
        <Text style={styles.hint}>People with the same keyword are matched with you first.</Text>
      )}

      {trending.length || suggested.length ? (
        <>
          <View style={styles.trendHead}>
            <Flame size={15} color="#F2711C" />
            <T v="caption">{trending.length ? 'Trending now' : 'Popular keywords'}</T>
          </View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingRight: 24 }}>
            {trending.map(({ topic, people }) => (
              <Chip key={topic} label={`#${topic} · ${people}`} selected={value.includes(topic)} onPress={() => toggle(topic)} />
            ))}
            {suggested.map((t) => (
              <Chip key={t} label={`#${t}`} selected={value.includes(t)} onPress={() => toggle(t)} />
            ))}
          </ScrollView>
        </>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  inputRow: { flexDirection: 'row', alignItems: 'center', gap: 8, height: 48, borderRadius: 24, borderWidth: 1, borderColor: colors.border, backgroundColor: '#fff', paddingLeft: 14, paddingRight: 5, marginRight: 24, maxWidth: 560 },
  input: { flex: 1, height: '100%', fontFamily: font.body, fontSize: 15, color: colors.text, outlineStyle: 'none' } as any,
  addBtn: { width: 38, height: 38, borderRadius: 19, backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center' },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 10, marginRight: 24 },
  hint: { color: colors.muted, fontFamily: font.body, fontSize: 13, marginTop: 8, marginRight: 24 },
  trendHead: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 16, marginBottom: 8 },
});
