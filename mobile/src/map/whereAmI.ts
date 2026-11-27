import type { LngLat } from "./geo";

// "You are in <town>, <province>" from bundled city/municipality
// boundaries (assets/map/region8-towns.json, built by scripts/build-towns.mjs
// from geoBoundaries: NAMRIA / PSA / OCHA Philippines, CC BY 3.0 IGO).
// Works offline: a point-in-polygon test on the phone.

/** n name · p province ("" for independent cities) · b bbox · r polygons of flat [lng,lat,…] rings (outer first). */
export type Town = { n: string; p: string; b: [number, number, number, number]; r: number[][][] };
export type Here = { town: string; province: string };

let bundled: Town[] | null = null;
const bundledTowns = (): Town[] => (bundled ??= require("../../assets/map/region8-towns.json") as Town[]);

function inRing(x: number, y: number, ring: number[]): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 2; i < ring.length; j = i, i += 2) {
    const xi = ring[i];
    const yi = ring[i + 1];
    const xj = ring[j];
    const yj = ring[j + 1];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

/** The town containing `p`, or null (at sea, or outside the covered towns). */
export function whereAmI(p: LngLat, towns: Town[] = bundledTowns()): Here | null {
  const [x, y] = p;
  for (const t of towns) {
    if (x < t.b[0] || x > t.b[2] || y < t.b[1] || y > t.b[3]) continue;
    for (const [outer, ...holes] of t.r) {
      if (inRing(x, y, outer) && !holes.some((h) => inRing(x, y, h))) return { town: t.n, province: t.p };
    }
  }
  return null;
}

export function hereText(here: Here | null): string {
  if (!here) return "You are outside Region 8";
  return here.province ? `You are in ${here.town}, ${here.province}` : `You are in ${here.town}`;
}

export const BOUNDARY_ATTRIBUTION = "Boundaries: geoBoundaries (NAMRIA, PSA, OCHA), CC BY 3.0 IGO";
