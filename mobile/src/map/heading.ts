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
  // device axes in world (east, north); sin(beta) is the top edge's vertical part
  return headingFromAxes(-sa * cb, ca * cb, ca * sg + sa * sb * cg, sa * sg - ca * sb * cg, sb);
}

/**
 * Same as phoneHeading, for phones without a gyroscope: the rotation is
 * built from gravity (accelerometer, g) and the magnetic field (µT), in
 * Android device axes, the way SensorManager.getRotationMatrix does.
 */
export function headingFromGravityMag(
  acc: [number, number, number],
  mag: [number, number, number],
): number | null {
  const norm = (v: number[]) => Math.hypot(v[0], v[1], v[2]);
  const cross = (a: number[], b: number[]) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const an = norm(acc);
  if (an < 0.1) return null; // free fall
  const up = acc.map((x) => x / an);
  const h = cross(mag, up); // east, in device axes
  const hn = norm(h);
  if (hn < 0.1) return null; // no usable field (or pointing straight along gravity)
  const east = h.map((x) => x / hn);
  const north = cross(up, east);
  return headingFromAxes(east[1], north[1], east[2], north[2], up[1]);
}

/**
 * Heading from the device's top-edge axis Y and screen axis Z expressed in
 * world east/north, and Y's vertical part. Flat: Y rules; as the top edge
 * tilts up (or down), −Z weighted by Y's signed vertical part takes over.
 * The two agree, so there's no jump; a flat sideways roll doesn't bend it.
 */
function headingFromAxes(yE: number, yN: number, zE: number, zN: number, yUp: number): number | null {
  const e = yE - zE * yUp;
  const n = yN - zN * yUp;
  if (Math.hypot(e, n) < 1e-3) return null;
  return (((Math.atan2(e, n) * 180) / Math.PI) % 360 + 360) % 360;
}

/** Continue an unbounded angle toward a 0–360 reading the short way round (350 → 10 gives 370). */
export function unwrapAngle(prevUnwrapped: number, next0to360: number): number {
  const delta = ((((next0to360 - prevUnwrapped) % 360) + 540) % 360) - 180;
  return prevUnwrapped + delta;
}
