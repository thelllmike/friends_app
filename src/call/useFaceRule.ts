// "Show your face" rule (see face.shared.ts): during the first seconds of each chat, checks your own camera
// for a face. Returns whether to show the "show your face" animation and how many seconds are left; calls
// onFail once if no face showed in time. If the check can't tell (detector missing or failing), the rule
// is not enforced, so nobody is punished for a broken detector.
import { useEffect, useRef, useState } from 'react';
import { createFaceProbe, faceCheckSupported, FACE_RULE } from './face';

export function useFaceRule(stream: unknown, roomKey: string | null, onFail: () => void): { warn: boolean; secondsLeft: number } {
  const [warn, setWarn] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(Math.ceil(FACE_RULE.windowMs / 1000));
  const failRef = useRef(onFail);
  useEffect(() => { failRef.current = onFail; }, [onFail]);

  useEffect(() => {
    if (!roomKey || !stream || !faceCheckSupported) return;
    const probe = createFaceProbe(stream as never);
    const start = Date.now();
    let stop = false;
    let sawNoFace = false; // a real "no face" answer (not just "can't tell")
    let timer: ReturnType<typeof setTimeout> | null = null;
    const clock = setInterval(() => {
      setSecondsLeft(Math.max(0, Math.ceil((FACE_RULE.windowMs - (Date.now() - start)) / 1000)));
    }, 250);
    const finish = () => { stop = true; clearInterval(clock); if (timer) clearTimeout(timer); setWarn(false); };

    const tick = async () => {
      if (stop) return;
      const r = await probe.check();
      if (stop) return;
      const elapsed = Date.now() - start;
      if (r === true) { finish(); return; }
      if (r === false) sawNoFace = true;
      if (sawNoFace && elapsed >= FACE_RULE.warnAfterMs) setWarn(true);
      if (elapsed >= FACE_RULE.windowMs) {
        const failed = sawNoFace;
        finish();
        if (failed) failRef.current();
        return;
      }
      timer = setTimeout(tick, FACE_RULE.everyMs);
    };
    setSecondsLeft(Math.ceil(FACE_RULE.windowMs / 1000)); // eslint-disable-line react-hooks/set-state-in-effect
    tick();
    return () => { finish(); probe.dispose(); };
  }, [stream, roomKey]);

  return { warn, secondsLeft };
}
