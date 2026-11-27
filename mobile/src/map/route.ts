import { distanceMeters, type LngLat } from "./geo";

export type Route = {
  coordinates: LngLat[];
  distanceM: number;
  steps?: { text: string; distanceM: number }[];
};

/**
 * The line drawn between the user and the place.
 * Today: a straight line. A future offline road router replaces only this
 * function (returning road coordinates and turn-by-turn `steps`).
 */
export function getRoute(from: LngLat, to: LngLat): Route {
  return { coordinates: [from, to], distanceM: distanceMeters(from, to) };
}
