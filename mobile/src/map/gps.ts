import { palette } from "../theme/brand";

// How trustworthy the user's position is right now, and what the HUD says.

export type GpsQuality = "good" | "unstable" | "low" | "none";
export type GpsStatus = "searching" | "located" | "unstable" | "failed";

const GOOD_ACCURACY_M = 20;
const UNSTABLE_ACCURACY_M = 50;
const FRESH_MS = 5_000;
const STALE_MS = 15_000;
const SEARCH_TIMEOUT_MS = 30_000;

export const GPS_GREEN = "#3FB27F";
export const GPS_YELLOW = "#E8B931";

export const GPS_STATUS_TEXT: Record<GpsStatus, string> = {
  searching: "GPS · SEARCHING",
  located: "GPS · LOCATED",
  unstable: "GPS · UNSTABLE",
  failed: "GPS · FAILED TO LOCATE",
};

/** Judged by accuracy and by how old the last fix is (so it degrades with no new fixes). */
export function gpsQuality(
  accuracyM: number | null,
  lastFixAt: number | null,
  now: number,
): GpsQuality {
  if (lastFixAt === null) return "none";
  const age = now - lastFixAt;
  const acc = accuracyM ?? UNSTABLE_ACCURACY_M; // unknown accuracy is never "good"
  if (acc > UNSTABLE_ACCURACY_M || age > STALE_MS) return "low";
  if (acc > GOOD_ACCURACY_M || age >= FRESH_MS) return "unstable";
  return "good";
}

/**
 * HUD status. "Failed" means no usable position: denied, nothing after 30 s,
 * or fixes stopped arriving. A fresh but inaccurate fix (common indoors) is
 * "unstable" — the dot is still shown, with a red glow.
 */
export function gpsStatus(opts: {
  quality: GpsQuality;
  denied: boolean;
  activeSince: number;
  now: number;
  lastFixAt: number | null;
}): GpsStatus {
  const { quality, denied, activeSince, now, lastFixAt } = opts;
  if (denied) return "failed";
  if (quality === "none") return now - activeSince > SEARCH_TIMEOUT_MS ? "failed" : "searching";
  if (lastFixAt !== null && now - lastFixAt > STALE_MS) return "failed";
  return quality === "good" ? "located" : "unstable";
}

export function gpsColor(q: GpsQuality, isDark: boolean): string {
  switch (q) {
    case "good":
      return GPS_GREEN;
    case "unstable":
      return GPS_YELLOW;
    case "low":
      return isDark ? palette.carmineLight : palette.carmine;
    default:
      return palette.charcoal;
  }
}
