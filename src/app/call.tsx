// Searching (08), Video call (09), In-call chat (11), Report (10), No users (16), Partner left (17), No camera (14).
import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator, Animated, Easing, FlatList, KeyboardAvoidingView, Linking, Platform, Pressable, StyleSheet, Text, TextInput, View,
  useWindowDimensions,
} from 'react-native';
import { useRouter } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  Camera, CameraOff, ChevronDown, EyeOff, Flag, Heart, LogOut, MessageCircle, Mic, MicOff, PhoneOff, Radio as RadioIcon, Send,
  SkipForward, SwitchCamera, Users, VideoOff, CircleAlert, Maximize2, Minimize2, X, ChevronsLeft, ScanFace,
} from 'lucide-react-native';
import { useCall } from '@/call/useCall';
import { SWIPE_DISTANCE, useSwipeNext } from '@/call/useSwipeNext';
import { isWeb, VideoView } from '@/call/rtc';
import { NUDITY_FEATURE, nudityGuardSupported, useNudityGuard } from '@/call/nudity';
import { NUDITY_PREF } from '@/call/nudity.shared';
import { snapshotSupported, useLastFrame } from '@/call/snapshot';
import { FACE_RULE } from '@/call/face';
import { useFaceRule } from '@/call/useFaceRule';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { prefs } from '@/lib/storage';
import { RemotePlaceholder } from '@/components/Illustrations';
import { ReportSheet } from '@/components/ReportSheet';
import { StateScreen } from '@/components/StateScreen';
import { toast } from '@/components/Toast';
import { Avatar, Button, LogoMark, T } from '@/components/ui';
import { OldTv } from '@/components/OldTv';
import { StoreBadges } from '@/components/StoreBadges';
import { useMatch } from '@/lib/match';
import { colors, font, gradient, shadow } from '@/lib/theme';

const FACE_STRIKES_PREF = 'face_strikes';

const fmtTime = (s: number) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;

function useTimer(since: number | null) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!since) return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [since]);
  return since ? Math.max(0, Math.floor((now - since) / 1000)) : 0;
}

function Pulse() {
  const [v] = useState(() => new Animated.Value(0));
  useEffect(() => {
    const a = Animated.loop(Animated.timing(v, { toValue: 1, duration: 2000, easing: Easing.out(Easing.quad), useNativeDriver: true }));
    a.start();
    return () => a.stop();
  }, [v]);
  const ring = (delay: number) => {
    const p = Animated.modulo(Animated.add(v, delay), 1);
    return { transform: [{ scale: p.interpolate({ inputRange: [0, 1], outputRange: [0.6, 1.6] }) }], opacity: p.interpolate({ inputRange: [0, 1], outputRange: [0.55, 0] }) };
  };
  return (
    <View style={styles.pulseWrap}>
      {[0, 0.33, 0.66].map((d) => <Animated.View key={d} style={[styles.pulseRing, ring(d)]} />)}
      <LinearGradient colors={gradient.accent} style={[styles.pulseCore, shadow.glow]}><RadioIcon size={34} color="#fff" /></LinearGradient>
    </View>
  );
}

/** Seconds left until `until` (0 when it has passed or is null), updated every 250 ms. */
function useSecondsLeft(until: number | null) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!until) return;
    setNow(Date.now()); // eslint-disable-line react-hooks/set-state-in-effect
    const t = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(t);
  }, [until]);
  return until ? Math.max(0, Math.ceil((until - now) / 1000)) : 0;
}

/** "Show your face" animation over your own camera: a pulsing face outline with a short message. */
function FaceGuide({ title, sub }: { title: string; sub?: string }) {
  const [v] = useState(() => new Animated.Value(0));
  useEffect(() => {
    const a = Animated.loop(Animated.sequence([
      Animated.timing(v, { toValue: 1, duration: 800, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
      Animated.timing(v, { toValue: 0, duration: 800, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
    ]));
    a.start();
    return () => a.stop();
  }, [v]);
  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.faceScrim]} accessibilityLiveRegion="assertive">
      <Animated.View style={[styles.faceOval, {
        opacity: v.interpolate({ inputRange: [0, 1], outputRange: [0.55, 1] }),
        transform: [{ scale: v.interpolate({ inputRange: [0, 1], outputRange: [0.93, 1.07] }) }],
      }]}>
        <ScanFace size={40} color="#fff" />
      </Animated.View>
      <Text style={styles.faceTitle} accessibilityRole="header">{title}</Text>
      {sub ? <Text style={styles.faceSub}>{sub}</Text> : null}
    </View>
  );
}

function CtrlButton({ onPress, label, children, active = true, danger }: { onPress: () => void; label: string; children: React.ReactNode; active?: boolean; danger?: boolean }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={label} hitSlop={4}
      style={({ pressed }) => [styles.ctrl, danger && { backgroundColor: colors.danger, borderColor: colors.danger },
        !active && !danger && { backgroundColor: 'rgba(255,255,255,0.92)' }, pressed && { opacity: 0.7 }]}>
      {children}
    </Pressable>
  );
}

/** Web: browser full screen for the call page (bigger video). No-op on native. */
function useFullscreen() {
  const doc = isWeb ? (globalThis as any).document : null;
  const supported = !!doc?.fullscreenEnabled;
  const [on, setOn] = useState(false);
  useEffect(() => {
    if (!supported) return;
    const onChange = () => setOn(!!doc.fullscreenElement);
    doc.addEventListener('fullscreenchange', onChange);
    return () => {
      doc.removeEventListener('fullscreenchange', onChange);
      if (doc.fullscreenElement) doc.exitFullscreen?.().catch(() => {});
    };
  }, [supported, doc]);
  const toggle = () => {
    if (doc.fullscreenElement) doc.exitFullscreen?.().catch(() => {});
    else doc.documentElement.requestFullscreen?.().catch(() => {});
  };
  return { supported, on, toggle };
}

const AUTO_NEXT_MS = 2000;
// Web: at this width and up the two video tiles sit side by side; below it they stack.
const SPLIT_MIN_WIDTH = 760;

export default function CallScreen() {
  const router = useRouter();
  const { filters, countryName, addRecent, updateRecent } = useMatch();
  const call = useCall({
    filters,
    onMatched: (m) => addRecent({ ...m.partner, room_id: m.roomId, met_at: new Date().toISOString(), duration_seconds: null, shared_interests: m.shared }),
    onEnded: (e) => updateRecent(e.roomId, { duration_seconds: e.duration }),
  });
  const [chatOpen, setChatOpen] = useState(false);
  const [draft, setDraft] = useState('');
  const [reportOpen, setReportOpenState] = useState<null | 'live' | 'ended'>(null);
  // Still of the stranger's video, taken when the report sheet opens; sent only with a nudity report.
  const lastFrame = useLastFrame(call.phase === 'matched' ? call.remote : null);
  const [reportFrame, setReportFrame] = useState<string | null>(null);
  const setReportOpen = (v: null | 'live' | 'ended') => {
    setReportFrame(null);
    if (v) lastFrame().then(setReportFrame); // web: instant; phone: the next video frame (milliseconds)
    setReportOpenState(v);
  };
  // When the partner skips/leaves, search again automatically after a short pause, unless the user
  // tapped Stop or is filling in a report (it resumes when the report sheet closes).
  // Stop applies to this one ended call (keyed by its room), so the next one auto-advances again.
  const [stoppedRoom, setStoppedRoom] = useState<string | null>(null);
  const endedRoom = call.lastEnded?.roomId ?? null;
  const autoNextStopped = stoppedRoom !== null && stoppedRoom === endedRoom;
  const setAutoNextStopped = (_: true) => setStoppedRoom(endedRoom ?? 'none');
  useEffect(() => {
    if (call.phase !== 'partner_left' || autoNextStopped || reportOpen) return;
    const t = setTimeout(() => call.joinQueue(), AUTO_NEXT_MS);
    return () => clearTimeout(t);
  }, [call.phase, autoNextStopped, reportOpen]); // eslint-disable-line react-hooks/exhaustive-deps
  const [stopped, setStopped] = useState(false);
  // Stop works from the moment the search screen shows (camera starting, reconnecting or searching).
  const stoppedSearch = stopped && (call.phase === 'searching' || call.phase === 'starting' || call.phase === 'reconnecting' || call.phase === 'no_users');
  const stopSearch = () => { call.cancelSearch(); setStopped(true); };
  const startAgain = () => { setStopped(false); call.joinQueue(); };
  const seconds = useTimer(call.connectedAt);
  const listRef = useRef<FlatList>(null);
  const { width } = useWindowDimensions();
  const fullscreen = useFullscreen();
  // While searching, show how many people are online (refreshed every 10 s).
  const searchingNow = call.phase === 'searching' || call.phase === 'starting' || call.phase === 'reconnecting';
  const [online, setOnline] = useState<number | null>(null);
  useEffect(() => {
    if (!searchingNow) return;
    let alive = true;
    const load = () => api<{ online: number }>('/online-count', { auth: false }).then((r) => alive && setOnline(r.online)).catch(() => {});
    load();
    const t = setInterval(load, 10000);
    return () => { alive = false; clearInterval(t); };
  }, [searchingNow]);
  // Swipe left on the stranger's video = Next. Shown once as a hint on phones (app and narrow web).
  const matchedNow = call.phase === 'matched' && !!call.match;
  const swipe = useSwipeNext(matchedNow && !reportOpen, () => call.next());
  const touchUi = !isWeb || width < SPLIT_MIN_WIDTH;
  const [swipeHint, setSwipeHint] = useState(false);
  useEffect(() => {
    if (!matchedNow || !touchUi) return;
    let t: ReturnType<typeof setTimeout> | undefined;
    prefs.get<boolean>('swipe_hint_seen', false).then((seen) => {
      if (seen) return;
      prefs.set('swipe_hint_seen', true);
      setSwipeHint(true);
      t = setTimeout(() => setSwipeHint(false), 5000);
    });
    return () => { if (t) clearTimeout(t); };
  }, [matchedNow, touchUi]);
  const swipeStyle = { transform: [{ translateX: swipe.x }] };
  const swipeCue = (
    <Animated.View pointerEvents="none" style={[styles.swipeCue, {
      opacity: swipeHint ? 1 : swipe.x.interpolate({ inputRange: [-SWIPE_DISTANCE, -10, 0], outputRange: [1, 0.3, 0], extrapolate: 'clamp' }),
    }]}>
      <ChevronsLeft size={18} color="#fff" /><Text style={styles.swipeCueText}>{swipeHint ? 'Swipe left to skip' : 'Next'}</Text>
    </Animated.View>
  );
  // Nudity protection (Premium): blur the stranger's video when nudity shows, skip if it keeps showing.
  const { me } = useAuth();
  const [nudityPref, setNudityPref] = useState(true);
  useEffect(() => { prefs.get<boolean>(NUDITY_PREF, true).then(setNudityPref); }, []);
  const guardOn = NUDITY_FEATURE && nudityGuardSupported && !!me?.is_premium && nudityPref;
  const { blurred } = useNudityGuard(call.phase === 'matched' ? call.remote : null, guardOn, () => {
    toast('We skipped someone because nudity was detected. You can report them from Recent.');
    call.next();
  });

  // "Show your face" rule: each chat with no face on your camera in its first 20 s counts once, silently.
  // The 20th such chat shows the "show your face" animation, then ends with a wait countdown, and the
  // count starts again.
  const [waitUntil, setWaitUntil] = useState<number | null>(null);
  const waitLeft = useSecondsLeft(waitUntil);
  const waiting = waitUntil !== null;
  const [strikes, setStrikes] = useState(0);
  useEffect(() => { prefs.get<number>(FACE_STRIKES_PREF, 0).then(setStrikes); }, []);
  const lastChance = strikes >= FACE_RULE.strikesBeforeWait - 1;
  const face = useFaceRule(call.local, call.phase === 'matched' && call.match && call.connectedAt ? call.match.roomId : null, () => {
    const n = strikes + 1;
    if (n < FACE_RULE.strikesBeforeWait) { setStrikes(n); prefs.set(FACE_STRIKES_PREF, n); return; }
    setStrikes(0); prefs.set(FACE_STRIKES_PREF, 0);
    call.hangUp();
    setChatOpen(false);
    setWaitUntil(Date.now() + FACE_RULE.waitMs);
  });
  useEffect(() => {
    if (!waitUntil || waitLeft > 0) return;
    setWaitUntil(null); // eslint-disable-line react-hooks/set-state-in-effect
    setStopped(false);
    call.joinQueue();
  }, [waitUntil, waitLeft]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { if (call.error) { toast(call.error, 'error'); call.setError(null); } }, [call.error]); // eslint-disable-line
  useEffect(() => { if (call.messages.length) setTimeout(() => listRef.current?.scrollToEnd({ animated: true }), 50); }, [call.messages.length]);

  const exit = () => {
    call.shutdown();
    if (router.canGoBack()) router.back(); else router.replace('/home');
  };

  const partner = call.match?.partner ?? call.lastEnded?.partner ?? null;
  const partnerName = partner?.display_name || 'This person';
  const filterLabels = useMemo(() => [
    filters.country === 'Anywhere' || call.searchInfo?.countryRelaxed ? 'Anywhere' : countryName(filters.country),
    filters.gender === 'Anywhere' || call.searchInfo?.premium === false ? 'Everyone'
      : filters.gender === 'female' ? 'Women' : filters.gender === 'male' ? 'Men' : 'Other',
    ...filters.topics.map((t) => `#${t}`),
  ], [filters, countryName, call.searchInfo?.premium, call.searchInfo?.countryRelaxed]);

  // ---- full-screen states ---------------------------------------------------------------------------
  if (call.phase === 'no_camera') {
    return (
      <StateScreen tone="red" Icon={CameraOff} title="Camera access is off"
        text="Friends needs your camera and mic to connect you with people."
        primary={{ title: isWeb ? 'Try again' : 'Open Settings', onPress: () => (isWeb ? call.start() : Linking.openSettings()) }}
        secondary={{ title: 'Not now', onPress: exit }}>
        <View style={{ width: '100%', gap: 10, marginTop: 28 }}>
          {['Camera', 'Microphone'].map((l) => (
            <View key={l} style={styles.permRow}><T v="bodyStrong">{l}</T><Text style={{ color: colors.danger, fontFamily: font.semi, fontSize: 13 }}>Off</Text></View>
          ))}
          {!isWeb ? <Pressable onPress={call.start}><T v="caption" style={{ textAlign: 'center', color: colors.accent, marginTop: 6 }}>I’ve turned them on, try again</T></Pressable> : null}
        </View>
      </StateScreen>
    );
  }
  if (call.phase === 'no_users') {
    return (
      <StateScreen tone="blue" Icon={Users} title="No one around right now"
        text={filters.country !== 'Anywhere' || filters.gender !== 'Anywhere'
          ? 'Try again in a moment, or open your filters to widen the search.'
          : 'Try again in a moment. More people join all the time.'}
        primary={{ title: 'Search again', onPress: call.joinQueue }}
        secondary={{ title: filters.country !== 'Anywhere' || filters.gender !== 'Anywhere' ? 'Edit filters' : 'Back to home', onPress: exit }} />
    );
  }
  if (call.phase === 'banned' || call.phase === 'replaced' || call.phase === 'error') {
    const t = call.phase === 'banned'
      ? { title: 'Your account is paused', text: 'You can’t start chats right now because of reports on your account. Try again later.' }
      : call.phase === 'replaced'
        ? { title: 'Friends is open somewhere else', text: 'You started a chat on another device or tab, so this one was closed.' }
        : { title: 'Something went wrong', text: 'We couldn’t start the chat. Check your connection and try again.' };
    return <StateScreen tone="red" Icon={CircleAlert} title={t.title} text={t.text}
      primary={{ title: call.phase === 'banned' ? 'Back to home' : 'Try again', onPress: call.phase === 'banned' ? exit : call.start }}
      secondary={call.phase === 'banned' ? undefined : { title: 'Back to home', onPress: exit }} />;
  }

  const inCall = call.phase === 'matched' && !!call.match;
  const m = call.match;
  const showChat = chatOpen && inCall;

  // ---- pieces shared by the full-screen (app) and split (web) layouts ------------------------------
  const partnerInfo = inCall && m ? (
    <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center', flexShrink: 1 }}>
      <View style={styles.partnerPill}>
        {m.partner.photo_url ? <Avatar uri={m.partner.photo_url} size={34} /> : (
          <View style={styles.cc}><Text style={styles.ccText}>{m.partner.country || '?'}</Text></View>
        )}
        <View style={{ flexShrink: 1 }}>
          <Text style={styles.pName} numberOfLines={1}>{m.partner.display_name || 'Someone'}{m.partner.age ? `, ${m.partner.age}` : ''}</Text>
          {m.partner.country ? <Text style={styles.pCountry} numberOfLines={1}>{countryName(m.partner.country)}</Text> : null}
        </View>
      </View>
      <View style={styles.timer}><Text style={styles.timerText} accessibilityLabel={`Call time ${fmtTime(seconds)}`}>{call.connectedAt ? fmtTime(seconds) : 'Connecting…'}</Text></View>
    </View>
  ) : null;

  const flipButton = (
    <Pressable style={styles.roundGlass} onPress={call.flipCamera} accessibilityRole="button" accessibilityLabel="Switch camera"><SwitchCamera size={20} color="#fff" /></Pressable>
  );

  const selfVideo = call.local ? (call.camOn ? <VideoView stream={call.local} mirror={call.front} style={StyleSheet.absoluteFill} /> : (
    <View style={[StyleSheet.absoluteFill, { alignItems: 'center', justifyContent: 'center', backgroundColor: '#3A2418' }]}><VideoOff size={22} color="#fff" /></View>
  )) : null;

  const searchContent = (compact: boolean) => (
    <View style={styles.searchMid}>
     <View style={styles.tvPanel}>
      {compact ? <ActivityIndicator size="large" color="#fff" style={{ marginBottom: 16 }} /> : <Pulse />}
      <Text style={[styles.searchTitle, compact && { fontSize: 20 }]} accessibilityRole="header">
        {call.phase === 'reconnecting' ? 'Reconnecting…' : call.phase === 'starting' ? 'Starting camera…' : 'Finding someone…'}
      </Text>
      <Text style={styles.searchSub}>
        {call.searchInfo?.filtersIgnored ? 'The gender filter is a Premium feature, so we’re matching you with everyone.'
          : call.searchInfo?.countryRelaxed && filters.country !== 'Anywhere'
            ? `No one from ${countryName(filters.country)} right now, so we’re connecting you with anyone online.`
          : call.quiet ? 'It’s quiet right now. Stay here and we’ll connect you as soon as someone joins.'
            : 'Matching you with someone online right now'}
      </Text>
      {online !== null && call.phase === 'searching' ? (
        <Text style={[styles.searchSub, { marginTop: 6, fontSize: 13 }]}>
          {online <= 1 ? 'You’re the only one online at the moment' : `${online.toLocaleString()} people online`}
        </Text>
      ) : null}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 10, marginTop: compact ? 12 : 18 }}>
        {filterLabels.map((l) => <View key={l} style={styles.glassChip}><Text style={styles.glassChipText}>{l}</Text></View>)}
      </View>
     </View>
    </View>
  );

  const chatList = showChat ? (
    <FlatList ref={listRef} data={call.messages} keyExtractor={(x) => x.id} style={styles.chatList}
      contentContainerStyle={{ paddingHorizontal: 16, gap: 10, paddingBottom: 8, flexGrow: 1, justifyContent: 'flex-end' }}
      ListEmptyComponent={<Text style={[styles.searchSub, { textAlign: 'center' }]}>Say hi to {m?.partner.display_name || 'your match'} 👋</Text>}
      renderItem={({ item }) => (
        <View style={[styles.bubble, item.mine ? styles.mine : styles.theirs, item.pending && { opacity: 0.7 }]}>
          <Text style={[styles.bubbleText, item.mine && { color: '#fff' }]}>{item.text}</Text>
        </View>
      )} />
  ) : null;

  const likesPill = inCall && m && m.shared.length ? (
    <View style={styles.likes}><Heart size={14} color="#FF8FA3" /><Text style={styles.likesText} numberOfLines={1}>You both like {m.shared.slice(0, 2).join(' and ')}</Text></View>
  ) : null;
  const sendDraft = () => { call.sendChat(draft); setDraft(''); };

  const bottomBar = inCall && m ? (
    <View style={styles.bottom}>
      {!showChat && m.shared.length ? (
        <View style={styles.likes}><Heart size={14} color="#FF8FA3" /><Text style={styles.likesText}>You both like {m.shared.slice(0, 2).join(' and ')}</Text></View>
      ) : null}
      {showChat ? (
        <View style={styles.chatBar}>
          <Pressable style={styles.roundGlass} onPress={() => setChatOpen(false)} accessibilityLabel="Hide chat" accessibilityRole="button"><ChevronDown size={20} color="#fff" /></Pressable>
          <TextInput testID="chat-input" value={draft} onChangeText={setDraft} placeholder="Say something nice…" placeholderTextColor="rgba(255,255,255,0.6)"
            style={styles.chatInput} maxLength={500} returnKeyType="send" onSubmitEditing={() => { call.sendChat(draft); setDraft(''); }} blurOnSubmit={false} />
          <Pressable testID="chat-send" style={[styles.roundGlass, { backgroundColor: colors.accent, borderColor: colors.accent }]} accessibilityLabel="Send" accessibilityRole="button"
            onPress={() => { call.sendChat(draft); setDraft(''); }}><Send size={18} color="#fff" /></Pressable>
          <Pressable style={styles.roundGlass} onPress={call.next} accessibilityLabel="Next person" accessibilityRole="button"><SkipForward size={20} color="#fff" /></Pressable>
        </View>
      ) : (
        <>
          <View style={styles.ctrls}>
            <CtrlButton label={call.micOn ? 'Mute microphone' : 'Unmute microphone'} onPress={call.toggleMic} active={call.micOn}>
              {call.micOn ? <Mic size={22} color="#fff" /> : <MicOff size={22} color={colors.text} />}
            </CtrlButton>
            <CtrlButton label={call.camOn ? 'Turn camera off' : 'Turn camera on'} onPress={call.toggleCam} active={call.camOn}>
              {call.camOn ? <Camera size={22} color="#fff" /> : <CameraOff size={22} color={colors.text} />}
            </CtrlButton>
            <CtrlButton label="Open chat" onPress={() => setChatOpen(true)}><MessageCircle size={22} color="#fff" /></CtrlButton>
            <CtrlButton label="Report" onPress={() => setReportOpen('live')}><Flag size={22} color="#fff" /></CtrlButton>
            <CtrlButton label="End call" danger onPress={() => { call.hangUp(); exit(); }}><PhoneOff size={22} color="#fff" /></CtrlButton>
          </View>
          <Button testID="next" title="Next" onPress={call.next} iconRight={<SkipForward size={20} color="#fff" />} />
        </>
      )}
    </View>
  ) : (
    <View style={styles.bottom}>
      {stoppedSearch || waiting ? null : <Button testID="stop-search" title="Stop" kind="dark" onPress={stopSearch} style={styles.cancel} />}
    </View>
  );

  const overlays = (
    <>
      {/* ---- partner left (17) */}
      {call.phase === 'partner_left' && !isWeb ? (
        <View style={[StyleSheet.absoluteFill, styles.leftScrim]}>
          <View style={[styles.leftCard, isWeb && { width: '100%', maxWidth: 420, alignSelf: 'center' }]}>
            <View style={styles.leftIcon}><LogOut size={26} color="#F0A030" /></View>
            <T v="h2" style={{ textAlign: 'center', marginTop: 18 }} accessibilityRole="header">{partnerName} left the chat</T>
            {autoNextStopped ? (
              <>
                <T style={{ textAlign: 'center', color: colors.muted, fontSize: 14, marginTop: 8, marginBottom: 22 }}>Ready to meet someone new?</T>
                <Button testID="find-next" title="Find next" onPress={call.joinQueue} />
                <Button title="Back to home" kind="secondary" onPress={exit} style={{ marginTop: 10 }} />
              </>
            ) : (
              <>
                <View style={styles.autoNextRow} accessibilityLiveRegion="polite">
                  <ActivityIndicator size="small" color={colors.accent} />
                  <T style={{ color: colors.muted, fontSize: 14 }}>Finding someone new…</T>
                </View>
                <Button testID="auto-next-stop" title="Stop" kind="secondary" onPress={() => setAutoNextStopped(true)} />
              </>
            )}
            {call.lastEnded ? (
              <Pressable onPress={() => setReportOpen('ended')} style={styles.reportLink} accessibilityRole="button">
                <Flag size={14} color={colors.muted} /><Text style={styles.reportLinkText}>Report this user</Text>
              </Pressable>
            ) : null}
          </View>
        </View>
      ) : null}

      <ReportSheet visible={!!reportOpen} name={partnerName} onClose={() => setReportOpen(null)}
        sendsPicture={snapshotSupported && !!reportFrame}
        onSubmit={async (reason, block) => {
          const wasLive = reportOpen === 'live';
          await call.report(reason, block, wasLive ? undefined : call.lastEnded?.roomId,
            reason === 'nudity_or_sexual' ? reportFrame : null);
          setReportOpen(null);
          toast(block ? 'Reported and blocked. Thanks for keeping Friends safe.' : 'Thanks, we’ll review your report.');
          if (wasLive) call.joinQueue();
        }} />
    </>
  );

  // ---- web: after the partner leaves the stranger's tile turns into an old TV with static; once the user
  // taps Stop it also offers the phone apps.
  // Stopped (by the user, or after the partner left and the user tapped Stop): the old TV with the logo,
  // a way to start again, and on the web the App Store / Google Play badges (never inside the iOS app:
  // Apple doesn't allow pointing to other stores).
  const stoppedPanel = (title: string, startTestID: string, onStart: () => void, startTitle: string) => (
    <View style={styles.tvMid} accessibilityLiveRegion="polite">
      <View style={[styles.tvPanel, { gap: 8 }]}>
        <LogoMark size={64} />
        <Text style={styles.tvTitle} accessibilityRole="header">{title}</Text>
        <Text style={styles.searchSub}>Ready to meet someone new?</Text>
        <View style={styles.tvButtons}>
          <Button testID={startTestID} title={startTitle} onPress={onStart} style={{ minWidth: 160 }} />
          <Button title="Back to home" kind="dark" onPress={exit} style={{ minWidth: 160 }} />
        </View>
        {isWeb ? (
          <>
            <Text style={[styles.searchSub, { marginTop: 18, marginBottom: 6, fontSize: 13 }]}>Friends on your phone</Text>
            <StoreBadges />
          </>
        ) : null}
        {call.phase === 'partner_left' && call.lastEnded ? (
          <Pressable onPress={() => setReportOpen('ended')} style={styles.reportLink} accessibilityRole="button">
            <Flag size={14} color="rgba(255,255,255,0.75)" /><Text style={[styles.reportLinkText, { color: 'rgba(255,255,255,0.75)' }]}>Report this user</Text>
          </Pressable>
        ) : null}
      </View>
    </View>
  );

  const tvContent = (
    <View style={StyleSheet.absoluteFill}>
      <OldTv />
      {autoNextStopped ? stoppedPanel(`${partnerName} left the chat`, 'find-next', call.joinQueue, 'Find next') : (
        <View style={styles.tvMid} accessibilityLiveRegion="polite">
          <View style={[styles.tvPanel, { gap: 8 }]}>
            <LogoMark size={64} />
            <Text style={styles.tvTitle} accessibilityRole="header">{partnerName} left the chat</Text>
            <View style={[styles.autoNextRow, { marginTop: 6 }]}>
              <ActivityIndicator size="small" color="#fff" />
              <Text style={styles.searchSub}>Finding someone new…</Text>
            </View>
            <Button testID="auto-next-stop" title="Stop" kind="dark" onPress={() => setAutoNextStopped(true)} style={{ minWidth: 160 }} />
            {call.lastEnded ? (
              <Pressable onPress={() => setReportOpen('ended')} style={styles.reportLink} accessibilityRole="button">
                <Flag size={14} color="rgba(255,255,255,0.75)" /><Text style={[styles.reportLinkText, { color: 'rgba(255,255,255,0.75)' }]}>Report this user</Text>
              </Pressable>
            ) : null}
          </View>
        </View>
      )}
    </View>
  );
  const waitContent = (
    <View style={StyleSheet.absoluteFill}>
      <OldTv />
      <View style={styles.tvMid} accessibilityLiveRegion="polite">
        <View style={[styles.tvPanel, { gap: 8 }]}>
          <View style={styles.waitRing}><Text style={styles.waitNum} accessibilityLabel={`${waitLeft} seconds`}>{waitLeft}</Text></View>
          <Text style={styles.tvTitle} accessibilityRole="header">We couldn’t see your face</Text>
          <Text style={styles.searchSub}>Chats on Friends are face to face. Put your face in the camera. You can meet someone new in {waitLeft} s.</Text>
          <Button title="Back to home" kind="dark" onPress={exit} style={{ minWidth: 160, marginTop: 10 }} />
        </View>
      </View>
    </View>
  );
  const faceGuide = waiting ? <FaceGuide title={call.camOn ? 'Show your face' : 'Turn your camera on'} sub="Keep your face in the camera" />
    : inCall && face.warn && lastChance ? <FaceGuide title={call.camOn ? 'Show your face' : 'Turn your camera on'} sub={`The chat ends in ${face.secondsLeft} s if we can’t see you`} />
      : null;
  const stoppedContent = stoppedPanel('You stopped searching', 'start-again', startAgain, 'Start again');

  // ---- stranger and you in two big tiles that fill the screen, on web and in the app (side by side on
  // wide screens, stacked on phones). Wide: one-row controls under the tiles, chat in a side panel.
  const wide = width >= SPLIT_MIN_WIDTH;
  const sideChat = wide && showChat;
  const fsButton = fullscreen.supported ? (
    <Pressable style={styles.roundGlass} onPress={fullscreen.toggle} accessibilityRole="button"
      accessibilityLabel={fullscreen.on ? 'Exit full screen' : 'Full screen'}>
      {fullscreen.on ? <Minimize2 size={18} color="#fff" /> : <Maximize2 size={18} color="#fff" />}
    </Pressable>
  ) : null;
  const wideBar = inCall && m ? (
    <View style={styles.wideBar}>
      <CtrlButton label={call.micOn ? 'Mute microphone' : 'Unmute microphone'} onPress={call.toggleMic} active={call.micOn}>
        {call.micOn ? <Mic size={22} color="#fff" /> : <MicOff size={22} color={colors.text} />}
      </CtrlButton>
      <CtrlButton label={call.camOn ? 'Turn camera off' : 'Turn camera on'} onPress={call.toggleCam} active={call.camOn}>
        {call.camOn ? <Camera size={22} color="#fff" /> : <CameraOff size={22} color={colors.text} />}
      </CtrlButton>
      <CtrlButton label={chatOpen ? 'Hide chat' : 'Open chat'} onPress={() => setChatOpen(!chatOpen)}><MessageCircle size={22} color="#fff" /></CtrlButton>
      <CtrlButton label="Report" onPress={() => setReportOpen('live')}><Flag size={22} color="#fff" /></CtrlButton>
      <CtrlButton label="End call" danger onPress={() => { call.hangUp(); exit(); }}><PhoneOff size={22} color="#fff" /></CtrlButton>
      <Button testID="next" title="Next" onPress={call.next} iconRight={<SkipForward size={20} color="#fff" />} style={{ width: 200 }} />
    </View>
  ) : (
    <View style={styles.wideBar}>
      {stoppedSearch || waiting ? null : <Button testID="stop-search" title="Stop" kind="dark" onPress={stopSearch} style={[styles.cancel, { width: 280 }]} />}
    </View>
  );
  const page = (
      <View style={[styles.splitPage, wide && styles.splitPageWide]}>
        <View style={[styles.splitMain, { flexDirection: wide ? 'row' : 'column' }]}>
          <View style={[styles.split, { flexDirection: wide ? 'row' : 'column' }, showChat && !wide && { flex: 0.9 }]}>
            {/* stranger */}
            <View style={[styles.tile, !wide && { flex: 1.4 }]} testID="tile-stranger" {...swipe.panHandlers}>
              {inCall && !waiting ? (
                <>
                  <Animated.View style={[StyleSheet.absoluteFill, swipeStyle]}>
                    <RemotePlaceholder />
                    {call.remote ? <VideoView stream={call.remote} style={[StyleSheet.absoluteFill, blurred && styles.blurred]} /> : null}
                  </Animated.View>
                  {blurred ? <View style={styles.hiddenNote} accessibilityLiveRegion="polite"><EyeOff size={18} color="#fff" /><Text style={styles.hiddenText}>Hidden: nudity detected</Text></View> : null}
                  <LinearGradient colors={['rgba(18,10,6,0.55)', 'transparent']} style={styles.tileShade} pointerEvents="none" />
                  {swipeCue}
                </>
              ) : waiting ? waitContent : call.phase === 'partner_left' ? tvContent : <><OldTv />{stoppedSearch ? stoppedContent : searchContent(!wide)}</>}
              <View style={[styles.tileTop, { justifyContent: 'space-between' }]}>
                {partnerInfo ?? <View style={styles.tileTag}><Text style={styles.tileTagText}>Stranger</Text></View>}
                {fsButton}
              </View>
              {wide && !showChat && likesPill ? <View style={styles.tileBottom}>{likesPill}</View> : null}
            </View>
            {/* you */}
            <View style={styles.tile} testID="tile-you">
              {selfVideo}
              {faceGuide}
              <View style={[styles.tileTop, { justifyContent: 'space-between' }]}>
                <View style={styles.tileTag}><Text style={styles.tileTagText}>You</Text></View>
                {!inCall ? flipButton : null}
              </View>
            </View>
          </View>
          {sideChat ? (
            <View style={styles.sideChat}>
              <View style={styles.sideChatHead}>
                <Text style={styles.tileTagText}>Chat with {m?.partner.display_name || 'your match'}</Text>
                <Pressable style={styles.roundGlassSm} onPress={() => setChatOpen(false)} accessibilityLabel="Hide chat" accessibilityRole="button"><X size={16} color="#fff" /></Pressable>
              </View>
              {chatList}
              <View style={styles.chatBar}>
                <TextInput testID="chat-input" value={draft} onChangeText={setDraft} placeholder="Say something nice…" placeholderTextColor="rgba(255,255,255,0.6)"
                  style={styles.chatInput} maxLength={500} returnKeyType="send" onSubmitEditing={sendDraft} blurOnSubmit={false} autoFocus />
                <Pressable testID="chat-send" style={[styles.roundGlass, { backgroundColor: colors.accent, borderColor: colors.accent }]} accessibilityLabel="Send" accessibilityRole="button"
                  onPress={sendDraft}><Send size={18} color="#fff" /></Pressable>
              </View>
            </View>
          ) : null}
        </View>
        {!wide && chatList ? <View style={styles.splitChat}>{chatList}</View> : null}
        {wide ? wideBar : bottomBar}
      </View>
  );
  return (
    <View style={styles.root}>
      <LinearGradient colors={gradient.call} style={StyleSheet.absoluteFill} />
      {isWeb ? page : (
        <SafeAreaView style={{ flex: 1 }} edges={['top', 'bottom']}>
          <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>{page}</KeyboardAvoidingView>
        </SafeAreaView>
      )}
      {overlays}
    </View>
  );
}

const glass = { backgroundColor: 'rgba(255,255,255,0.14)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.22)' };
const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.night },
  topShade: { position: 'absolute', top: 0, left: 0, right: 0, height: 160 },
  bottomShade: { position: 'absolute', bottom: 0, left: 0, right: 0, height: 320 },
  top: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 16, paddingTop: 8, minHeight: 56, zIndex: 3 },
  partnerPill: { flexDirection: 'row', alignItems: 'center', gap: 10, ...glass, backgroundColor: 'rgba(31,19,12,0.55)', borderRadius: 26, paddingLeft: 5, paddingRight: 14, height: 48, maxWidth: 220 },
  cc: { width: 36, height: 36, borderRadius: 18, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center' },
  ccText: { fontFamily: font.semi, fontSize: 12, color: colors.text },
  pName: { color: '#fff', fontFamily: font.semi, fontSize: 15 },
  pCountry: { color: 'rgba(255,255,255,0.75)', fontFamily: font.body, fontSize: 12 },
  timer: { ...glass, backgroundColor: 'rgba(31,19,12,0.55)', borderRadius: 18, paddingHorizontal: 12, height: 36, justifyContent: 'center' },
  timerText: { color: '#fff', fontFamily: font.semi, fontSize: 14, fontVariant: ['tabular-nums'] },
  camPill: { flexDirection: 'row', alignItems: 'center', gap: 8, ...glass, borderRadius: 18, paddingHorizontal: 14, height: 36 },
  camPillText: { color: '#fff', fontFamily: font.medium, fontSize: 14 },
  roundGlass: { width: 44, height: 44, borderRadius: 22, ...glass, alignItems: 'center', justifyContent: 'center' },
  selfTile: { position: 'absolute', top: 120, right: 16, width: 104, height: 148, borderRadius: 20, overflow: 'hidden', borderWidth: 2, borderColor: 'rgba(255,255,255,0.85)', backgroundColor: '#3A2418', zIndex: 2 },
  selfTileSearching: { top: 120, width: 84, height: 120, opacity: 0.9 },
  youLabel: { position: 'absolute', bottom: 6, alignSelf: 'center', color: '#fff', fontFamily: font.semi, fontSize: 12, textShadowColor: 'rgba(0,0,0,0.5)', textShadowRadius: 4 },
  faceScrim: { alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(18,10,6,0.5)', paddingHorizontal: 16 },
  faceOval: { width: 110, height: 144, borderRadius: 72, borderWidth: 3, borderColor: colors.accent, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.08)' },
  faceTitle: { color: '#fff', fontFamily: font.display, fontSize: 18, textAlign: 'center', marginTop: 14 },
  faceSub: { color: 'rgba(255,255,255,0.85)', fontFamily: font.medium, fontSize: 13, textAlign: 'center', marginTop: 4 },
  waitRing: { width: 84, height: 84, borderRadius: 42, borderWidth: 4, borderColor: colors.accent, alignItems: 'center', justifyContent: 'center' },
  waitNum: { color: '#fff', fontFamily: font.display, fontSize: 32 },
  tvPanel: { alignItems: 'center', backgroundColor: 'rgba(18,10,6,0.78)', borderRadius: 24, paddingHorizontal: 24, paddingVertical: 22, maxWidth: 480, borderWidth: 1, borderColor: 'rgba(255,255,255,0.12)' },
  tvMid: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 20, gap: 8 },
  tvTitle: { color: '#fff', fontFamily: font.display, fontSize: 22, textAlign: 'center', marginTop: 10 },
  tvButtons: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, justifyContent: 'center', marginTop: 10 },
  searchMid: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 24 },
  pulseWrap: { width: 220, height: 220, alignItems: 'center', justifyContent: 'center', marginBottom: 36 },
  pulseRing: { position: 'absolute', width: 160, height: 160, borderRadius: 80, borderWidth: 1.5, borderColor: 'rgba(90,160,255,0.8)' },
  pulseCore: { width: 92, height: 92, borderRadius: 46, alignItems: 'center', justifyContent: 'center' },
  searchTitle: { color: '#fff', fontFamily: font.display, fontSize: 26, textAlign: 'center' },
  searchSub: { color: 'rgba(255,255,255,0.75)', fontFamily: font.body, fontSize: 15, textAlign: 'center', marginTop: 8 },
  glassChip: { ...glass, borderRadius: 18, paddingHorizontal: 14, height: 36, justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.10)' },
  glassChipText: { color: '#fff', fontFamily: font.medium, fontSize: 14 },
  bottom: { paddingHorizontal: 16, paddingBottom: 8, gap: 14, zIndex: 3 },
  cancel: { borderWidth: 1, borderColor: 'rgba(255,255,255,0.18)', borderRadius: 22, overflow: 'hidden' },
  likes: { alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 8, ...glass, backgroundColor: 'rgba(31,19,12,0.6)', borderRadius: 18, paddingHorizontal: 14, height: 36 },
  likesText: { color: '#fff', fontFamily: font.medium, fontSize: 14 },
  ctrls: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 2 },
  ctrl: { width: 56, height: 56, borderRadius: 28, ...glass, backgroundColor: 'rgba(31,19,12,0.55)', alignItems: 'center', justifyContent: 'center' },
  chatList: { flex: 1 },
  bubble: { maxWidth: '78%', borderRadius: 18, paddingHorizontal: 14, paddingVertical: 10 },
  mine: { alignSelf: 'flex-end', backgroundColor: colors.accent, borderBottomRightRadius: 6 },
  theirs: { alignSelf: 'flex-start', backgroundColor: 'rgba(31,19,12,0.72)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.14)', borderBottomLeftRadius: 6 },
  bubbleText: { color: '#fff', fontFamily: font.body, fontSize: 15, lineHeight: 21 },
  chatBar: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  chatInput: { flex: 1, height: 48, borderRadius: 24, ...glass, backgroundColor: 'rgba(31,19,12,0.6)', paddingHorizontal: 16, color: '#fff', fontFamily: font.body, fontSize: 15 },
  permRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', backgroundColor: '#fff', borderRadius: 16, borderWidth: 1, borderColor: colors.border, paddingHorizontal: 16, height: 52 },
  leftScrim: { backgroundColor: 'rgba(24,14,8,0.55)', justifyContent: 'center', paddingHorizontal: 20, zIndex: 10 },
  leftCard: { backgroundColor: '#fff', borderRadius: 28, padding: 24, ...shadow.card },
  leftIcon: { width: 64, height: 64, borderRadius: 32, backgroundColor: '#FFF1DE', alignSelf: 'center', alignItems: 'center', justifyContent: 'center' },
  autoNextRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, marginTop: 10, marginBottom: 22 },
  reportLink: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, marginTop: 18 },
  reportLinkText: { color: colors.muted, fontFamily: font.medium, fontSize: 13 },
  // nudity protection
  blurred: { filter: 'blur(36px)', transform: [{ scale: 1.15 }] } as any,
  hiddenNote: { position: 'absolute', alignSelf: 'center', top: '45%', flexDirection: 'row', alignItems: 'center', gap: 8, ...glass, backgroundColor: 'rgba(31,19,12,0.75)', borderRadius: 18, paddingHorizontal: 14, height: 36, zIndex: 2 },
  hiddenText: { color: '#fff', fontFamily: font.semi, fontSize: 14 },
  // swipe left = next
  swipeCue: { position: 'absolute', right: 16, top: '42%', flexDirection: 'row', alignItems: 'center', gap: 6, ...glass, backgroundColor: 'rgba(31,19,12,0.7)', borderRadius: 18, paddingHorizontal: 14, height: 36, zIndex: 2 },
  swipeCueText: { color: '#fff', fontFamily: font.semi, fontSize: 14 },
  // web split layout
  splitPage: { flex: 1, padding: 12, gap: 12 },
  splitPageWide: { padding: 12, gap: 12, width: '100%' },
  splitMain: { flex: 1, gap: 12, minHeight: 0 },
  split: { flex: 1, gap: 12, minHeight: 0 },
  tile: { flex: 1, minHeight: 0, borderRadius: 20, overflow: 'hidden', backgroundColor: '#24150C', borderWidth: 1, borderColor: 'rgba(255,255,255,0.14)' },
  tileShade: { position: 'absolute', top: 0, left: 0, right: 0, height: 110 },
  tileTop: { position: 'absolute', top: 12, left: 12, right: 12, flexDirection: 'row', alignItems: 'center', zIndex: 2 },
  tileTag: { ...glass, backgroundColor: 'rgba(31,19,12,0.6)', borderRadius: 14, paddingHorizontal: 12, height: 30, justifyContent: 'center' },
  tileTagText: { color: '#fff', fontFamily: font.semi, fontSize: 13 },
  splitChat: { height: 160, borderRadius: 16, backgroundColor: 'rgba(31,19,12,0.45)', paddingTop: 8 },
  tileBottom: { position: 'absolute', left: 12, right: 12, bottom: 12, flexDirection: 'row', zIndex: 2 },
  wideBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 12 },
  sideChat: { width: 340, minHeight: 0, borderRadius: 20, padding: 10, gap: 8, backgroundColor: 'rgba(31,19,12,0.55)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.14)' },
  sideChatHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingLeft: 6 },
  roundGlassSm: { width: 32, height: 32, borderRadius: 16, ...glass, alignItems: 'center', justifyContent: 'center' },
});
