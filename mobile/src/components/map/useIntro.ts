import { useCallback, useEffect, useRef, useState } from "react";
import { AccessibilityInfo, Animated, Easing } from "react-native";
import { INTRO, type IntroPhase } from "../../map/intro";

const REDUCED_HUD_MS = 300;

/**
 * Drives the map intro each time it opens: cover → scan (top to bottom) →
 * HUD entrance → done. Tap-to-skip via `skip()`; "reduce motion" skips the
 * scan and just fades the HUD in.
 */
export function useIntro(visible: boolean) {
  const progress = useRef(new Animated.Value(0)).current; // scan line 0 (top) → 1 (bottom)
  const hud = useRef(new Animated.Value(0)).current; // HUD entrance 0 → 1
  const [phase, setPhase] = useState<IntroPhase>("cover");
  const [neonOn, setNeonOn] = useState(true);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const anims = useRef<Animated.CompositeAnimation[]>([]);

  const stopAll = useCallback(() => {
    timers.current.forEach(clearTimeout);
    timers.current = [];
    anims.current.forEach((a) => a.stop());
    anims.current = [];
  }, []);

  const skip = useCallback(() => {
    stopAll();
    progress.setValue(1);
    hud.setValue(1);
    setNeonOn(false);
    setPhase("done");
  }, [stopAll, progress, hud]);

  useEffect(() => {
    stopAll();
    progress.setValue(0);
    hud.setValue(0);
    setPhase("cover");
    setNeonOn(true);
    if (!visible) return;

    let cancelled = false;
    const at = (ms: number, fn: () => void) => timers.current.push(setTimeout(fn, ms));
    const run = (a: Animated.CompositeAnimation) => {
      anims.current.push(a);
      a.start();
    };
    const timing = (v: Animated.Value, duration: number) =>
      Animated.timing(v, { toValue: 1, duration, easing: Easing.inOut(Easing.cubic), useNativeDriver: true });

    AccessibilityInfo.isReduceMotionEnabled()
      .catch(() => false)
      .then((reduced) => {
        if (cancelled) return;
        if (reduced) {
          progress.setValue(1);
          setNeonOn(false);
          setPhase("hud");
          run(timing(hud, REDUCED_HUD_MS));
          at(REDUCED_HUD_MS, () => setPhase("done"));
          return;
        }
        const scanEnd = INTRO.coverHoldMs + INTRO.scanMs;
        at(INTRO.coverHoldMs, () => {
          setPhase("scan");
          run(timing(progress, INTRO.scanMs));
        });
        at(scanEnd, () => {
          setNeonOn(false); // neon roads fade out via their opacity transition
          setPhase("hud");
          run(timing(hud, INTRO.hudMs));
        });
        at(scanEnd + INTRO.hudMs, () => setPhase("done"));
      });

    return () => {
      cancelled = true;
      stopAll();
    };
  }, [visible, stopAll, progress, hud]);

  useEffect(() => stopAll, [stopAll]);

  return { progress, hud, phase, neonOn, skip };
}
