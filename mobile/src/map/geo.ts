// Straight-line geography helpers for the place map (no network needed).

export type LngLat = [lng: number, lat: number];

const EARTH_RADIUS_M = 6371008.8;
const toRad = (d: number) => (d * Math.PI) / 180;
const toDeg = (r: number) => (r * 180) / Math.PI;

/** Great-circle (haversine) distance in metres. */
export function distanceMeters(a: LngLat, b: LngLat): number {
  const dLat = toRad(b[1] - a[1]);
  const dLng = toRad(b[0] - a[0]);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(a[1])) * Math.cos(toRad(b[1])) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_RADIUS_M * Math.asin(Math.sqrt(h));
}

/** Initial bearing from a to b, in degrees [0, 360). 0 = north, 90 = east. */
export function bearingDegrees(a: LngLat, b: LngLat): number {
  const φ1 = toRad(a[1]);
  const φ2 = toRad(b[1]);
  const Δλ = toRad(b[0] - a[0]);
  const y = Math.sin(Δλ) * Math.cos(φ2);
  const x =
    Math.cos(φ1) * Math.sin(φ2) - Math.sin(φ1) * Math.cos(φ2) * Math.cos(Δλ);
  return (toDeg(Math.atan2(y, x)) + 360) % 360;
}

const POINTS = [
  { name: "north", arrow: "↑" },
  { name: "northeast", arrow: "↗" },
  { name: "east", arrow: "→" },
  { name: "southeast", arrow: "↘" },
  { name: "south", arrow: "↓" },
  { name: "southwest", arrow: "↙" },
  { name: "west", arrow: "←" },
  { name: "northwest", arrow: "↖" },
] as const;

/** One of 8 compass points; each covers a 45° sector centred on its direction. */
export function compassPoint(deg: number): { name: string; arrow: string } {
  const i = Math.round((((deg % 360) + 360) % 360) / 45) % 8;
  return { ...POINTS[i] };
}

/** "850 m" under 1 km (nearest 10 m), otherwise "2.4 km". */
export function formatDistance(m: number): string {
  const rounded = Math.round(m / 10) * 10;
  return rounded < 1000 ? `${rounded} m` : `${(m / 1000).toFixed(1)} km`;
}

/** Closer than this counts as being at the place. */
export const HERE_RADIUS_M = 30;

/** Card copy for the trip from `from` to `to`. */
export function describeLeg(
  from: LngLat,
  to: LngLat,
): { distanceText: string; directionText: string | null } {
  const d = distanceMeters(from, to);
  if (d < HERE_RADIUS_M) return { distanceText: "You're here", directionText: null };
  const p = compassPoint(bearingDegrees(from, to));
  return { distanceText: formatDistance(d), directionText: `head ${p.name} ${p.arrow}` };
}

/** Metres from `p` to the nearest point of a polyline (flat-earth; fine at street scale). */
export function distanceToPolylineM(p: LngLat, line: LngLat[]): number {
  if (line.length === 0) return Infinity;
  const kx = Math.cos((p[1] * Math.PI) / 180) * 111_320;
  const ky = 110_540;
  if (line.length === 1) return Math.hypot((line[0][0] - p[0]) * kx, (line[0][1] - p[1]) * ky);
  let best = Infinity;
  for (let i = 1; i < line.length; i++) {
    const ax = (line[i - 1][0] - p[0]) * kx;
    const ay = (line[i - 1][1] - p[1]) * ky;
    const vx = (line[i][0] - line[i - 1][0]) * kx;
    const vy = (line[i][1] - line[i - 1][1]) * ky;
    const vv = vx * vx + vy * vy;
    const t = vv > 0 ? Math.min(1, Math.max(0, -(ax * vx + ay * vy) / vv)) : 0;
    best = Math.min(best, Math.hypot(ax + t * vx, ay + t * vy));
  }
  return best;
}
