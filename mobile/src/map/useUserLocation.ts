import * as Location from "expo-location";
import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import type { LngLat } from "./geo";

export type UserLocationStatus = "idle" | "locating" | "ready" | "denied";

// One GPS watcher shared by the place page (warm start) and the map, so the
// phone is already locked on when the map opens. GPS needs no internet; with
// internet Android gets the first fix faster on its own.

type Fix = {
  position: LngLat | null;
  accuracyM: number | null;
  lastFixAt: number | null;
  /** The phone's last known position: shown dimmed at once, never counted as a fix. */
  lastKnown: LngLat | null;
};
const NO_FIX: Fix = { position: null, accuracyM: null, lastFixAt: null, lastKnown: null };

// Highest-accuracy GNSS mode, a fix every second even when standing still,
// so fix age stays a meaningful signal-quality measure (see gps.ts).
const WATCH_OPTIONS = {
  accuracy: Location.Accuracy.BestForNavigation,
  timeInterval: 1000,
  distanceInterval: 0,
};

let fix: Fix = NO_FIX;
let holders = 0;
let generation = 0;
let sub: Location.LocationSubscription | null = null;
const listeners = new Set<() => void>();

const emit = (next: Fix) => {
  fix = next;
  listeners.forEach((l) => l());
};

function startWatch() {
  const gen = ++generation;
  Location.getLastKnownPositionAsync()
    .then((loc) => {
      if (gen === generation && loc && !fix.position)
        emit({ ...fix, lastKnown: [loc.coords.longitude, loc.coords.latitude] });
    })
    .catch(() => {});
  Location.watchPositionAsync(WATCH_OPTIONS, (loc) => {
    if (gen !== generation) return;
    emit({
      position: [loc.coords.longitude, loc.coords.latitude],
      accuracyM: loc.coords.accuracy ?? null,
      lastFixAt: loc.timestamp ?? Date.now(),
      lastKnown: fix.lastKnown,
    });
  })
    .then((s) => {
      if (gen !== generation) s.remove();
      else sub = s;
    })
    .catch(() => {}); // the hook reports "locating" until a fix; status decays to FAILED
}

function stopWatch() {
  generation++;
  sub?.remove();
  sub = null;
  emit(NO_FIX);
}

/** Hold the shared watcher (caller has permission); returns the release. */
function acquire(): () => void {
  if (++holders === 1) startWatch();
  let released = false;
  return () => {
    if (released) return;
    released = true;
    if (--holders === 0) stopWatch();
  };
}

/**
 * Start GPS early (call when the place page opens), but only if permission
 * was already granted: never shows a permission dialog. Returns the release.
 */
export function warmUpLocation(): () => void {
  let release: (() => void) | null = null;
  let cancelled = false;
  (async () => {
    const perm = await Location.getForegroundPermissionsAsync();
    if (cancelled || perm.status !== "granted") return;
    if (!(await Location.hasServicesEnabledAsync()) || cancelled) return;
    release = acquire();
  })().catch(() => {});
  return () => {
    cancelled = true;
    release?.();
  };
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

/**
 * Live GPS position while `active` (works offline). Asks for foreground
 * permission only when it becomes active, and lets go of the shared watcher
 * as soon as it goes inactive or unmounts.
 */
export function useUserLocation(active: boolean): Fix & {
  status: UserLocationStatus;
  canAskAgain: boolean;
  retry: () => void;
} {
  const [phase, setPhase] = useState<"idle" | "watching" | "denied">("idle");
  const [attempt, setAttempt] = useState(0);
  // false after a permanent denial: asking again shows no dialog, so the UI
  // should send the user to system settings instead.
  const [canAskAgain, setCanAskAgain] = useState(true);
  const shared = useSyncExternalStore(subscribe, () => fix);

  useEffect(() => {
    if (!active) {
      setPhase("idle");
      return;
    }
    let cancelled = false;
    let release: (() => void) | null = null;
    setPhase("watching");

    (async () => {
      const perm = await Location.requestForegroundPermissionsAsync();
      if (cancelled) return;
      setCanAskAgain(perm.status === "granted" || perm.canAskAgain !== false);
      const servicesOn = perm.status === "granted" && (await Location.hasServicesEnabledAsync());
      if (cancelled) return;
      if (!servicesOn) {
        setPhase("denied");
        return;
      }
      release = acquire();
      // Precise / high-accuracy location off (Android): ask once per open.
      const providers = await Location.getProviderStatusAsync().catch(() => null);
      if (!cancelled && providers?.networkAvailable === false)
        Location.enableNetworkProviderAsync().catch(() => {}); // refusal is fine: GPS still works
    })().catch(() => {
      if (!cancelled) setPhase("denied");
    });

    return () => {
      cancelled = true;
      release?.();
    };
  }, [active, attempt]);

  const retry = useCallback(() => setAttempt((n) => n + 1), []);
  const shown = phase === "watching" ? shared : NO_FIX;
  const status: UserLocationStatus =
    phase === "idle" ? "idle" : phase === "denied" ? "denied" : shown.position ? "ready" : "locating";
  return { ...shown, status, canAskAgain, retry };
}
