import React, { useEffect, useRef } from 'react';
import { StyleSheet, View } from 'react-native';

/** Old-TV "no signal" look for the stranger's tile on the web: moving static, scanlines and a dark edge. */
export function OldTv() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const cv = ref.current;
    const cx = cv?.getContext('2d');
    if (!cv || !cx) return;
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const W = 160, H = 100; // drawn small and scaled up: chunky, cheap static
    cv.width = W; cv.height = H;
    const img = cx.createImageData(W, H);
    let raf = 0, last = 0;
    const draw = (t: number) => {
      raf = requestAnimationFrame(draw);
      if (t - last < 60) return; // ~16 fps is enough for static
      last = t;
      const d = img.data;
      for (let i = 0; i < d.length; i += 4) {
        const v = (Math.random() * 120) | 0;
        d[i] = v; d[i + 1] = v; d[i + 2] = v + 8; d[i + 3] = 255;
      }
      cx.putImageData(img, 0, 0);
    };
    if (reduce) { draw(0); cancelAnimationFrame(raf); } else raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, []);
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <canvas ref={ref} aria-hidden style={{ width: '100%', height: '100%', imageRendering: 'pixelated', opacity: 0.55 }} />
      <div aria-hidden style={{
        position: 'absolute', inset: 0,
        background: 'repeating-linear-gradient(0deg, rgba(0,0,0,0.28) 0px, rgba(0,0,0,0.28) 1px, transparent 1px, transparent 3px)',
      }} />
      <div aria-hidden style={{
        position: 'absolute', inset: 0,
        background: 'radial-gradient(ellipse at center, rgba(14,31,71,0.15) 35%, rgba(5,10,25,0.92) 100%)',
      }} />
    </View>
  );
}
