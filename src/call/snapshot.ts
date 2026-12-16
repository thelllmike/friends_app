// Native: react-native-webrtc can't read frames from the remote video yet, so reports go without a picture
// (the server then relies on the number of reports and on admins).
export const snapshotSupported = false;

export function useLastFrame(_stream: unknown): () => string | null {
  return () => null;
}
