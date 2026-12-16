// iPhone/Android: one still of the stranger's video, taken only when Report is pressed. Uses a small
// native addition to react-native-webrtc (patches/react-native-webrtc+*.patch): it grabs the next decoded
// frame of the remote video track and returns an upright JPEG (max 640 px).
import { NativeModules } from 'react-native';
import type { MediaStream } from 'react-native-webrtc';

const MAX_SIDE = 640;
type Native = { mediaStreamTrackCaptureFrame?: (pcId: number, trackId: string, maxSide: number) => Promise<string | null> };
const webrtc = NativeModules.WebRTCModule as Native | undefined;

export const snapshotSupported = typeof webrtc?.mediaStreamTrackCaptureFrame === 'function';

export function useLastFrame(stream: MediaStream | null): () => Promise<string | null> {
  return async () => {
    // Remote tracks know which peer connection they belong to (react-native-webrtc internals).
    const track = stream?.getVideoTracks()[0] as unknown as { id: string; _peerConnectionId?: number } | undefined;
    if (!track || !snapshotSupported || track._peerConnectionId === undefined) return null;
    try {
      const b64 = await webrtc!.mediaStreamTrackCaptureFrame!(track._peerConnectionId, track.id, MAX_SIDE);
      return b64 ? `data:image/jpeg;base64,${b64}` : null;
    } catch {
      return null;
    }
  };
}
