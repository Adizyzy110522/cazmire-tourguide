import type { GpsStatus } from "./gps";

// Little HUD tooltips when the GPS status changes (Cebuano, copy as given).

export const GPS_TIP_WEAK = "Balhin ug laing lugar nga hawan bai"; // move to a more open spot
export const GPS_TIP_GOOD = "Nadetect na ka, dawg"; // you've been detected

const WEAK_MS = 4000;
const GOOD_MS = 3000;
const WEAK_EVERY_MS = 30_000;

const isWeak = (s: GpsStatus) => s === "unstable" || s === "failed";

/** Tip to show for a status change (`weak` marks it for the 30 s limit), or null. */
export function nextGpsTip(
  prev: GpsStatus | null,
  next: GpsStatus,
  lastWeakAt: number | null,
  now: number,
): { text: string; ms: number; weak: boolean } | null {
  if (prev === next) return null;
  if (next === "located") return { text: GPS_TIP_GOOD, ms: GOOD_MS, weak: false };
  if (isWeak(next)) {
    if (lastWeakAt !== null && now - lastWeakAt < WEAK_EVERY_MS) return null;
    return { text: GPS_TIP_WEAK, ms: WEAK_MS, weak: true };
  }
  return null;
}
