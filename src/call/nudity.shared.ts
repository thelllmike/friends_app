// Shared settings for nudity protection (web: nudity.web.ts, apps: nudity.ts).

/** Master switch: the feature stays hidden everywhere until EXPO_PUBLIC_NUDITY_PROTECTION=on. */
export const NUDITY_FEATURE = process.env.EXPO_PUBLIC_NUDITY_PROTECTION === 'on';

export const GUARD = {
  intervalMs: 700,       // how often the stranger's video is checked
  threshold: 0.6,        // nudity score at or above this blurs the video
  clearAfterChecks: 2,   // clean checks in a row before the blur is removed
  skipAfterMs: 3000,     // nudity for this long skips to the next person
};

export const NUDITY_PREF = 'nudity_protection';
