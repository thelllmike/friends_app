// Android/iOS: nudity protection needs native access to the remote video frames (react-native-webrtc
// does not expose them), so it is not available in the apps yet. The web version is in nudity.web.ts.
export { NUDITY_FEATURE } from './nudity.shared';
export const nudityGuardSupported = false;

export function nudityScore(_: { className: string; probability: number }[]): number { return 0; }

export function useNudityGuard(_stream: unknown, _enabled: boolean, _onSkip: () => void): { blurred: boolean } {
  return { blurred: false };
}
