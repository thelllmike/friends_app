// Keeps a call alive while the app is in the background. Android: a foreground service with an
// ongoing notification (camera + microphone). Other platforms: no-op (iOS keeps audio via the
// "audio" background mode; browsers keep hidden tabs running).
import { requireOptionalNativeModule } from 'expo';
import { NativeModules, Platform } from 'react-native';

type Native = { start(title: string, text: string): boolean; stop(): void; setSpeaker?(on: boolean): boolean };
const native = requireOptionalNativeModule<Native>('CallService');

export function startCallService(title = 'Friends', text = 'Video chat in progress. Tap to return.'): boolean {
  try { return native?.start(title, text) ?? false; } catch { return false; }
}

export function stopCallService(): void {
  try { native?.stop(); } catch { /* not running */ }
}

/** Call audio through the loudspeaker (on) or back to normal (off); headphones and Bluetooth still take
 *  priority. Android: this module's AudioManager switch. iOS: a small addition to react-native-webrtc
 *  (patches/) that sets the audio session to video-chat mode with the loudspeaker. Web: no-op. */
export function setSpeaker(on: boolean): boolean {
  try {
    if (Platform.OS === 'ios') {
      const webrtc = NativeModules.WebRTCModule as { friendsSetSpeaker?: (on: boolean) => Promise<boolean> } | undefined;
      webrtc?.friendsSetSpeaker?.(on).catch(() => {});
      return !!webrtc?.friendsSetSpeaker;
    }
    return native?.setSpeaker?.(on) ?? false;
  } catch { return false; }
}
