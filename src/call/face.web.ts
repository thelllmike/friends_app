// Web: face check on your own camera with BlazeFace (TensorFlow.js, ~0.5 MB model served with the web
// build from /app/models/blazeface). Runs on this device; nothing is uploaded.
import type { FaceProbe } from './face.shared';

export { FACE_RULE } from './face.shared';
export const faceCheckSupported = true;

type Model = { estimateFaces: (el: HTMLVideoElement, returnTensors?: boolean) => Promise<{ probability?: number[] | unknown }[]> };
let modelP: Promise<Model> | null = null;
function loadModel(): Promise<Model> {
  if (!modelP) {
    const p: Promise<Model> = import('./faceModel').then((m) => m.loadFaceModel() as Promise<Model>);
    p.catch(() => { modelP = null; });
    modelP = p;
  }
  return modelP;
}

export function createFaceProbe(stream: MediaStream): FaceProbe {
  const video = document.createElement('video');
  video.muted = true; video.playsInline = true; video.srcObject = stream;
  video.play().catch(() => { /* muted autoplay is allowed; ignore */ });
  loadModel().catch(() => {});
  return {
    async check() {
      const track = stream.getVideoTracks()[0];
      if (!track || !track.enabled || track.readyState !== 'live') return false; // camera off = no face
      if (video.readyState < 2 || !video.videoWidth) return null;
      try {
        const model = await loadModel();
        const faces = await model.estimateFaces(video, false);
        return faces.length > 0;
      } catch {
        return null;
      }
    },
    dispose() { video.pause(); video.srcObject = null; },
  };
}
