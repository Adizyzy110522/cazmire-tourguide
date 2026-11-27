import { distanceMeters, type LngLat } from "./geo";
import type { RoadGraph } from "./graph/format";
import { createRouter, type RouteFail } from "./graph/router";

export type Route = {
  coordinates: LngLat[];
  distanceM: number;
  steps?: { text: string; distanceM: number }[];
};

let router: ReturnType<typeof createRouter> | null = null;
let current: RoadGraph | null = null;
const listeners = new Set<() => void>();

/** Install (or clear) the offline road graph; routes recompute when it changes. */
export function setRoadGraph(g: RoadGraph | null): void {
  if (g === current) return; // same (cached) graph: keep the built index
  current = g;
  router = g ? createRouter(g) : null;
  listeners.forEach((l) => l());
}

export function onRoadGraphChange(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/**
 * The line drawn between the user and the place: the best road route when
 * the offline road graph is loaded and both ends are within 5 km of a road,
 * otherwise a straight line (`byRoad: false`, with `fail` saying why).
 */
export function getRoute(
  from: LngLat,
  to: LngLat,
): Route & { byRoad: boolean; fail?: RouteFail["fail"] } {
  const r = router?.route(from, to);
  if (r && !("fail" in r)) return { ...r, byRoad: true };
  const straight = { coordinates: [from, to], distanceM: distanceMeters(from, to), byRoad: false };
  return r ? { ...straight, fail: r.fail } : straight;
}
