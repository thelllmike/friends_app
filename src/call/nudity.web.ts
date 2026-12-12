// Web nudity protection: checks the stranger's video on this device (nothing is uploaded) with NSFWJS
// (MobileNetV2, ~4 MB, loaded only when protection is on). Blurs at once; skips if it keeps happening.
import { useEffect, useRef, useState } from 'react';
import { GUARD } from './nudity.shared';

export { NUDITY_FEATURE } from './nudity.shared';
export const nudityGuardSupported = true;

type Model = { classify: (el: HTMLVideoElement, top?: number) => Promise<{ className: string; probability: number }[]> };
let modelP: Promise<Model> | null = null;
function loadModel(): Promise<Model> {
  if (!modelP) {
    const p: Promise<Model> = import('./nsfwModel').then((m) => m.loadNsfwModel() as Promise<Model>);
    p.catch(() => { modelP = null; });
    modelP = p;
  }
  return modelP;
}

/** Nudity score 0..1 from NSFWJS classes (Porn, Hentai count fully; Sexy counts a little). */
export function nudityScore(preds: { className: string; probability: number }[]): number {
  const p = Object.fromEntries(preds.map((x) => [x.className, x.probability])) as Record<string, number>;
  return (p.Porn ?? 0) + (p.Hentai ?? 0) + 0.3 * (p.Sexy ?? 0);
}

export function useNudityGuard(stream: MediaStream | null, enabled: boolean, onSkip: () => void): { blurred: boolean } {
  const [blurred, setBlurred] = useState(false);
  const skipRef = useRef(onSkip);
  useEffect(() => { skipRef.current = onSkip; }, [onSkip]);

  useEffect(() => {
    if (!enabled || !stream) return;
    let stop = false;
    let timer: ReturnType<typeof setTimeout> | null = null;
    let nudeSince: number | null = null;
    let clean = 0;
    let skipped = false;
    // Own hidden <video> so detection doesn't depend on how the tile is drawn.
    const video = document.createElement('video');
    video.muted = true; video.playsInline = true; video.srcObject = stream;
    video.play().catch(() => { /* autoplay of a muted video is allowed; ignore */ });

    const tick = async () => {
      if (stop) return;
      try {
        const model = await loadModel();
        if (!stop && video.readyState >= 2 && video.videoWidth > 0) {
          const nude = nudityScore(await model.classify(video, 5)) >= GUARD.threshold;
          if (nude) {
            clean = 0;
            nudeSince ??= Date.now();
            setBlurred(true);
            if (!skipped && Date.now() - nudeSince >= GUARD.skipAfterMs) { skipped = true; skipRef.current(); }
          } else if (++clean >= GUARD.clearAfterChecks) {
            nudeSince = null;
            setBlurred(false);
          }
        }
      } catch { /* model failed to load or a frame failed: try again next tick */ }
      if (!stop) timer = setTimeout(tick, GUARD.intervalMs);
    };
    tick();
    return () => { stop = true; if (timer) clearTimeout(timer); video.srcObject = null; setBlurred(false); };
  }, [stream, enabled]);

  return { blurred };
}
