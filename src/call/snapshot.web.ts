// Keeps the latest still of the stranger's video in memory (never uploaded on its own). It is sent only
// with a "Nudity or sexual content" report, so the server can check it.
import { useCallback, useEffect, useRef } from 'react';

const MAX_SIDE = 640;
const EVERY_MS = 2000;

export const snapshotSupported = true;

export function useLastFrame(stream: MediaStream | null): () => Promise<string | null> {
  const video = useRef<HTMLVideoElement | null>(null);
  const canvas = useRef<HTMLCanvasElement | null>(null);
  const has = useRef(false);

  const draw = useCallback((): boolean => {
    const v = video.current;
    if (!v || !v.videoWidth || v.readyState < 2) return false;
    const k = Math.min(1, MAX_SIDE / Math.max(v.videoWidth, v.videoHeight));
    const c = canvas.current ?? (canvas.current = document.createElement('canvas'));
    c.width = Math.round(v.videoWidth * k); c.height = Math.round(v.videoHeight * k);
    c.getContext('2d')?.drawImage(v, 0, 0, c.width, c.height);
    has.current = true;
    return true;
  }, []);

  useEffect(() => {
    if (!stream) return; // keep the last frame after the call ends (for "report after they left")
    has.current = false; // new partner: forget the previous one
    const v = document.createElement('video');
    v.muted = true; v.playsInline = true; v.srcObject = stream;
    v.play().catch(() => {});
    video.current = v;
    const t = setInterval(draw, EVERY_MS);
    return () => { clearInterval(t); v.pause(); v.srcObject = null; video.current = null; };
  }, [stream, draw]);

  /** A fresh still while the video is live, else the last one; JPEG data URL or null. */
  return useCallback(async () => {
    draw();
    if (!has.current || !canvas.current) return null;
    try { return canvas.current.toDataURL('image/jpeg', 0.8); } catch { return null; }
  }, [draw]);
}
