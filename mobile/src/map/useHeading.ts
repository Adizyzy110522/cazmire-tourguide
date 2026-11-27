import * as Location from "expo-location";
import { useEffect, useRef, useState } from "react";
import { smoothHeading } from "./heading";

const MIN_UPDATE_MS = 66; // ~15 updates a second is plenty for an arrow and dial

type Heading = { heading: number | null; accuracy: number | null };
const NONE: Heading = { heading: null, accuracy: null };

/**
 * Smoothed compass heading (degrees from north) from the phone's compass
 * sensor; works offline. Stays null if the phone has no heading sensor.
 */
export function useHeading(active: boolean): Heading {
  const [state, setState] = useState<Heading>(NONE);
  const smoothed = useRef<number | null>(null);
  const lastEmit = useRef(0);

  useEffect(() => {
    if (!active) {
      smoothed.current = null;
      setState(NONE);
      return;
    }
    let cancelled = false;
    let sub: Location.LocationSubscription | null = null;

    Location.watchHeadingAsync((h) => {
      if (cancelled) return;
      const raw = h.trueHeading >= 0 ? h.trueHeading : h.magHeading;
      if (!(raw >= 0)) return;
      smoothed.current = smoothHeading(smoothed.current, raw);
      const now = Date.now();
      if (now - lastEmit.current < MIN_UPDATE_MS) return;
      lastEmit.current = now;
      setState({ heading: smoothed.current, accuracy: h.accuracy ?? null });
    })
      .then((s) => {
        if (cancelled) s.remove();
        else sub = s;
      })
      .catch(() => {}); // no sensor: heading stays null

    return () => {
      cancelled = true;
      sub?.remove();
    };
  }, [active]);

  return state;
}
