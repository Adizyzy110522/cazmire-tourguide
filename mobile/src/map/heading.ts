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
