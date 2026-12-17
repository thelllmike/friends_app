// "Show your face" rule, shared by web (face.web.ts) and the apps (face.ts).
// At the start of every chat your own camera is checked on this device (nothing is uploaded). A chat with
// no face in its first 20 s counts once, silently. On the 20th such chat a "show your face" animation
// appears over your camera with a countdown; if there is still no face when the time runs out, the chat
// ends, you wait a short while before searching again, and the count starts over.

export const FACE_RULE = {
  windowMs: 20_000,   // a face must show within this long after the chat connects
  warnAfterMs: 3_000, // no face yet after this long: show the "show your face" animation
  everyMs: 1_000,     // how often your camera is checked
  waitMs: 20_000,     // no face in time: wait this long before searching again
  strikesBeforeWait: 20, // chats with no face before the warning + wait kick in (earlier ones only count)
};

/** Checks one camera stream for a face. check(): true/false, or null when it can't tell (then the rule is not enforced). */
export type FaceProbe = { check: () => Promise<boolean | null>; dispose: () => void };
