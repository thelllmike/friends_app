// iPhone/Android: face check on your own camera. A small native addition to react-native-webrtc
// (patches/react-native-webrtc+*.patch) grabs the next frame of the camera track and looks for a face
// with the phone's built-in detector (Apple Vision on iOS, android.media.FaceDetector on Android).
import { NativeModules } from 'react-native';
import type { MediaStream } from 'react-native-webrtc';
import type { FaceProbe } from './face.shared';

export { FACE_RULE } from './face.shared';

type Native = { mediaStreamTrackHasFace?: (pcId: number, trackId: string) => Promise<boolean | null> };
const webrtc = NativeModules.WebRTCModule as Native | undefined;

export const faceCheckSupported = typeof webrtc?.mediaStreamTrackHasFace === 'function';

export function createFaceProbe(stream: MediaStream): FaceProbe {
  return {
    async check() {
      const track = stream.getVideoTracks()[0] as unknown as { id: string; enabled: boolean; readyState?: string } | undefined;
      if (!track || !track.enabled || track.readyState === 'ended') return false; // camera off = no face
      if (!faceCheckSupported) return null;
      try {
        const r = await webrtc!.mediaStreamTrackHasFace!(-1, track.id); // -1 = a local (own camera) track
        return typeof r === 'boolean' ? r : null;
      } catch {
        return null;
      }
    },
    dispose() {},
  };
}
