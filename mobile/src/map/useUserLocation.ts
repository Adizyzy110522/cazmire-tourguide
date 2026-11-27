import * as Location from "expo-location";
import { useCallback, useEffect, useState } from "react";
import type { LngLat } from "./geo";

export type UserLocationStatus = "idle" | "locating" | "ready" | "denied";

type State = {
  status: UserLocationStatus;
  position: LngLat | null;
  accuracyM: number | null;
  lastFixAt: number | null;
};

const NO_FIX = { position: null, accuracyM: null, lastFixAt: null };
const IDLE: State = { status: "idle", ...NO_FIX };

/**
 * Live GPS position while `active` (works offline: GPS needs no data).
 * Asks for foreground permission only when it becomes active, and stops
 * watching as soon as it goes inactive or unmounts.
 */
export function useUserLocation(
  active: boolean,
): State & { canAskAgain: boolean; retry: () => void } {
  const [state, setState] = useState<State>(IDLE);
  const [attempt, setAttempt] = useState(0);
  // false after a permanent denial: asking again shows no dialog, so the UI
  // should send the user to system settings instead.
  const [canAskAgain, setCanAskAgain] = useState(true);

  useEffect(() => {
    if (!active) {
      setState(IDLE);
      return;
    }
    let cancelled = false;
    let sub: Location.LocationSubscription | null = null;

    (async () => {
      setState({ status: "locating", ...NO_FIX });
      const perm = await Location.requestForegroundPermissionsAsync();
      if (cancelled) return;
      setCanAskAgain(perm.status === "granted" || perm.canAskAgain !== false);
      const servicesOn = perm.status === "granted" && (await Location.hasServicesEnabledAsync());
      if (cancelled) return;
      if (!servicesOn) {
        setState({ status: "denied", ...NO_FIX });
        return;
      }
      const s = await Location.watchPositionAsync(
        // Fixes every second even when standing still, so fix age stays a
        // meaningful signal-quality measure (see gps.ts).
        { accuracy: Location.Accuracy.High, timeInterval: 1000, distanceInterval: 0 },
        (loc) => {
          if (cancelled) return;
          setState({
            status: "ready",
            position: [loc.coords.longitude, loc.coords.latitude],
            accuracyM: loc.coords.accuracy ?? null,
            lastFixAt: loc.timestamp ?? Date.now(),
          });
        },
      );
      if (cancelled) s.remove();
      else sub = s;
    })().catch(() => {
      if (!cancelled) setState({ status: "denied", ...NO_FIX });
    });

    return () => {
      cancelled = true;
      sub?.remove();
    };
  }, [active, attempt]);

  const retry = useCallback(() => setAttempt((n) => n + 1), []);
  return { ...state, canAskAgain, retry };
}
