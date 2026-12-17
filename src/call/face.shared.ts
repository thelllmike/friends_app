// "Show your face" rule, shared by web (face.web.ts) and the apps (face.ts).
// At the start of every chat your own camera is checked on this device (nothing is uploaded). If no face
// shows, a "show your face" animation appears over your camera with a countdown; if there is still no
// face when the time runs out, the chat ends and you wait a short while before searching again.

export const FACE_RULE = {
  windowMs: 20_000,   // a face must show within this long after the chat connects
  warnAfterMs: 3_000, // no face yet after this long: show the "show your face" animation
  everyMs: 1_000,     // how often your camera is checked
  waitMs: 20_000,     // no face in time: wait this long before searching again
};

/** Checks one camera stream for a face. check(): true/false, or null when it can't tell (then the rule is not enforced). */
export type FaceProbe = { check: () => Promise<boolean | null>; dispose: () => void };
