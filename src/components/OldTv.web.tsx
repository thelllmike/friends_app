import React, { useEffect, useRef } from 'react';
import { StyleSheet, View } from 'react-native';

// Web: old-TV "no signal" snow drawn live on a canvas, so the grain stays fine and sharp at any size
// (the native build stretches small pictures, which looks blurry on a big desktop pane).
// One grain = GRAIN CSS pixels; redrawn ~14 times a second. Stands still for reduced motion.
const GRAIN = 2;
const FRAME_MS = 70;

export function OldTv({ dim = 0.35 }: { dim?: number }) {
  const ref = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    let img: ImageData | null = null;
    let words: Uint32Array | null = null;

    const fit = () => {
      const w = Math.max(1, Math.ceil(canvas.clientWidth / GRAIN));
      const h = Math.max(1, Math.ceil(canvas.clientHeight / GRAIN));
      if (canvas.width !== w || canvas.height !== h || !img) {
        canvas.width = w;
        canvas.height = h;
        img = ctx.createImageData(w, h);
        words = new Uint32Array(img.data.buffer);
      }
    };
    let seed = (Math.random() * 0xffffffff) >>> 0;
    const draw = () => {
      fit();
      if (!img || !words) return;
      for (let p = 0; p < words.length; p++) {
        // xorshift: fast enough for every grain, every frame
        seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5;
        const v = 30 + ((seed >>> 24) * 0.85) | 0;
        words[p] = 0xff000000 | (v << 16) | (v << 8) | v;
      }
      ctx.putImageData(img, 0, 0);
    };

    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    draw();
    const t = reduce?.matches ? null : setInterval(draw, FRAME_MS);
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(draw) : null;
    ro?.observe(canvas);
    return () => {
      if (t) clearInterval(t);
      ro?.disconnect();
    };
  }, []);

  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.root]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <canvas ref={ref} style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', imageRendering: 'pixelated' }} />
      {/* faint scanlines, like a CRT */}
      <View style={[StyleSheet.absoluteFill, { backgroundImage: 'repeating-linear-gradient(0deg, rgba(0,0,0,0.18) 0px, rgba(0,0,0,0.18) 1px, transparent 1px, transparent 3px)' } as object]} />
      <View style={[StyleSheet.absoluteFill, { backgroundColor: `rgba(18,10,6,${dim})` }]} />
    </View>
  );
}

const styles = StyleSheet.create({ root: { backgroundColor: '#1F130C', overflow: 'hidden' } });
