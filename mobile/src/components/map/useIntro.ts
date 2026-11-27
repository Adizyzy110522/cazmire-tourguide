import { useCallback, useEffect, useRef, useState } from "react";
import { AccessibilityInfo, Animated, Easing } from "react-native";
import { INTRO, type IntroPhase } from "../../map/intro";

const REDUCED_HUD_MS = 300;
// Glide: gentle start, long soft landing (no linear start or stop).
const SWEEP_EASE = Easing.bezier(0.45, 0, 0.25, 1);

/**
 * Drives the map intro each time it opens: cover (until the map is `ready`,
 * at most 1.5 s) → scan (top to bottom) → HUD entrance → done. Tap-to-skip
 * via `skip()`; "reduce motion" skips the scan and just fades the HUD in.
 */
export function useIntro(visible: boolean, ready = true) {
  const progress = useRef(new Animated.Value(0)).current; // scan line 0 (top) → 1 (bottom)
  const hud = useRef(new Animated.Value(0)).current; // HUD entrance 0 → 1
  const [phase, setPhase] = useState<IntroPhase>("cover");
  const [neonOn, setNeonOn] = useState(true);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const anims = useRef<Animated.CompositeAnimation[]>([]);
  const begin = useRef<(() => void) | null>(null); // starts the sweep (once) while waiting
  const readyNow = useRef(ready);
  readyNow.current = ready;

  const stopAll = useCallback(() => {
    begin.current = null;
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
    const timing = (v: Animated.Value, duration: number, easing = Easing.inOut(Easing.cubic)) =>
      Animated.timing(v, { toValue: 1, duration, easing, useNativeDriver: true });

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
        let begun = false;
        const start = () => {
          if (begun || cancelled) return;
          begun = true;
          begin.current = null;
          setPhase("scan");
          run(timing(progress, INTRO.scanMs, SWEEP_EASE));
          at(INTRO.scanMs, () => {
            setNeonOn(false); // neon roads fade out via their opacity transition
            setPhase("hud");
            run(timing(hud, INTRO.hudMs));
          });
          at(INTRO.scanMs + INTRO.hudMs, () => setPhase("done"));
        };
        if (readyNow.current) return start();
        begin.current = start; // the map reporting ready starts it...
        at(INTRO.readyCapMs, start); // ...or this, whichever comes first
      });

    return () => {
      cancelled = true;
      stopAll();
    };
  }, [visible, stopAll, progress, hud]);

  useEffect(() => {
    if (ready) begin.current?.();
  }, [ready]);

  useEffect(() => stopAll, [stopAll]);

  return { progress, hud, phase, neonOn, skip };
}
