// Swipe left on the stranger's video to skip to the next person (touch on phones; mouse drag works too).
// Only clearly horizontal drags are claimed, so taps on buttons and vertical chat scrolling still work.
import { useEffect, useState } from 'react';
import { Animated, PanResponder, Platform, useWindowDimensions } from 'react-native';

export const SWIPE_DISTANCE = 90; // px to the left that counts as a skip
const FLICK_VELOCITY = 0.5;       // or a quick flick of at least 30 px
const native = Platform.OS !== 'web';

export function useSwipeNext(enabled: boolean, onSwipe: () => void) {
  const [x] = useState(() => new Animated.Value(0));
  const { width } = useWindowDimensions();
  // Latest props for the gesture callbacks (the responder is created once).
  const [live] = useState(() => ({ current: { enabled, onSwipe, width } }));
  useEffect(() => { Object.assign(live.current, { enabled, onSwipe, width }); });
  useEffect(() => { if (!enabled) x.setValue(0); }, [enabled, x]);

  const [responder] = useState(() => {
    const back = () => Animated.spring(x, { toValue: 0, useNativeDriver: native, bounciness: 6 }).start();
    return PanResponder.create({
      onMoveShouldSetPanResponder: (_, g) => live.current.enabled && Math.abs(g.dx) > 14 && Math.abs(g.dx) > Math.abs(g.dy) * 2,
      onPanResponderTerminationRequest: () => false,
      onPanResponderMove: (_, g) => x.setValue(Math.min(0, g.dx)),
      onPanResponderRelease: (_, g) => {
        if (live.current.enabled && (g.dx < -SWIPE_DISTANCE || (g.dx < -30 && g.vx < -FLICK_VELOCITY))) {
          Animated.timing(x, { toValue: -live.current.width, duration: 160, useNativeDriver: native }).start(() => {
            live.current.onSwipe();
            x.setValue(0);
          });
        } else back();
      },
      onPanResponderTerminate: back,
    });
  });

  return { panHandlers: responder.panHandlers, x };
}
