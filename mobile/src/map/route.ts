import { distanceMeters, type LngLat } from "./geo";
import type { RoadGraph } from "./graph/format";
import { createRouter } from "./graph/router";

export type Route = {
  coordinates: LngLat[];
  distanceM: number;
  steps?: { text: string; distanceM: number }[];
};

let router: ReturnType<typeof createRouter> | null = null;
const listeners = new Set<() => void>();

/** Install (or clear) the offline road graph; routes recompute when it changes. */
export function setRoadGraph(g: RoadGraph | null): void {
  router = g ? createRouter(g) : null;
  listeners.forEach((l) => l());
}

export function onRoadGraphChange(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/**
 * The line drawn between the user and the place: the best road route when
 * the offline road graph is loaded and both ends are near a road, otherwise
 * a straight line (`byRoad: false`).
 */
export function getRoute(from: LngLat, to: LngLat): Route & { byRoad: boolean } {
  const r = router?.route(from, to);
  if (r) return { ...r, byRoad: true };
  return { coordinates: [from, to], distanceM: distanceMeters(from, to), byRoad: false };
}
