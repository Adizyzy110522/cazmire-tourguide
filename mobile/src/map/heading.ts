import { compassPoint } from "./geo";

/**
 * Circular low-pass filter: eases `prev` toward `next` by `alpha`, taking the
 * short way around (350° → 10° passes through north, not south).
 */
export function smoothHeading(prev: number | null, next: number, alpha = 0.25): number {
  if (prev === null) return ((next % 360) + 360) % 360;
  const delta = ((((next - prev) % 360) + 540) % 360) - 180; // shortest arc, -180..180
  return (((prev + alpha * delta) % 360) + 360) % 360;
}

const SHORT: Record<string, string> = {
  north: "N",
  northeast: "NE",
  east: "E",
  southeast: "SE",
  south: "S",
  southwest: "SW",
  west: "W",
  northwest: "NW",
};

/** "NE 47°"; "--°" when the heading is unknown. */
export function headingLabel(deg: number | null): string {
  if (deg === null) return "--°";
  const d = Math.round(((deg % 360) + 360) % 360) % 360;
  return `${SHORT[compassPoint(d).name]} ${d}°`;
}

/**
 * Compass direction (degrees from north) of the phone's top edge, from the
 * fused rotation sensor (expo-sensors DeviceMotion on Android: alpha =
 * −azimuth, beta = −pitch, gamma = roll, radians). Right whether the phone is
 * flat or tilted toward the user: the top-edge axis (+Y) rules when flat; as
 * the top edge tilts up its horizontal part shrinks and the out-of-the-back
 * axis (−Z), weighted by how upright the top edge is, takes over. Both point
 * the same way, so there's no jump; a sideways roll (flat) doesn't bend it.
 * Null if there's no usable horizontal direction.
 */
export function phoneHeading(alpha: number, beta: number, gamma: number): number | null {
  const sa = Math.sin(alpha);
  const ca = Math.cos(alpha);
  const sb = Math.sin(beta);
  const cb = Math.cos(beta);
  const sg = Math.sin(gamma);
  const cg = Math.cos(gamma);
  // device axes in world (east, north)
  const yE = -sa * cb;
  const yN = ca * cb;
  const zE = ca * sg + sa * sb * cg;
  const zN = sa * sg - ca * sb * cg;
  const upright = Math.abs(sb); // vertical part of the top-edge axis
  const e = yE - zE * upright;
  const n = yN - zN * upright;
  if (Math.hypot(e, n) < 1e-3) return null;
  return (((Math.atan2(e, n) * 180) / Math.PI) % 360 + 360) % 360;
}

/** Continue an unbounded angle toward a 0–360 reading the short way round (350 → 10 gives 370). */
export function unwrapAngle(prevUnwrapped: number, next0to360: number): number {
  const delta = ((((next0to360 - prevUnwrapped) % 360) + 540) % 360) - 180;
  return prevUnwrapped + delta;
}
