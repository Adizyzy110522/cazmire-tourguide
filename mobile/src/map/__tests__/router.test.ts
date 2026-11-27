import { buildGraph, type Way } from "../graph/format";
import { createRouter } from "../graph/router";
import { getRoute, setRoadGraph } from "../route";
import type { LngLat } from "../geo";

// A square A(1) B(2) C(3) D(4), ~1.1 km a side. The direct side A–B is a
// footway (4 km/h); the detour A–D–C–B is primary road (50 km/h).
const A: LngLat = [124.8, 10.3];
const B: LngLat = [124.81, 10.3];
const C: LngLat = [124.81, 10.31];
const D: LngLat = [124.8, 10.31];
const square: Way[] = [
  { cls: 4, nodeIds: [1, 2], coords: [A, B] },
  { cls: 0, nodeIds: [1, 4], coords: [A, D] },
  { cls: 0, nodeIds: [4, 3], coords: [D, C] },
  { cls: 0, nodeIds: [3, 2], coords: [C, B] },
];

afterEach(() => setRoadGraph(null));

test("router picks the faster road over the shorter footpath", () => {
  const r = createRouter(buildGraph(square)).route([124.8, 10.3001], [124.81, 10.3001]);
  expect(r).not.toBeNull();
  // goes up through D and C (lat 10.31), not straight along lat 10.30
  expect(r!.coordinates.some(([, lat]) => Math.abs(lat - 10.31) < 1e-9)).toBe(true);
  expect(r!.distanceM).toBeGreaterThan(3000);
});

test("router uses the footpath when it is the only sensible way", () => {
  // both ends sit mid-way along A–B: walking 200 m beats driving 3 km
  const r = createRouter(buildGraph(square)).route([124.804, 10.3001], [124.806, 10.3001]);
  expect(r).not.toBeNull();
  expect(r!.distanceM).toBeLessThan(400);
});

test("route touches both pins", () => {
  const from: LngLat = [124.8002, 10.3004];
  const to: LngLat = [124.8098, 10.3003];
  const r = createRouter(buildGraph(square)).route(from, to);
  expect(r!.coordinates[0]).toEqual(from);
  expect(r!.coordinates.at(-1)).toEqual(to);
});

test("far from any road the router gives up", () => {
  const r = createRouter(buildGraph(square)).route([124.8, 10.28], B); // ~2.2 km south
  expect(r).toBeNull();
});

test("getRoute falls back to a straight line when far from road", () => {
  setRoadGraph(buildGraph(square));
  const r = getRoute([124.8, 10.28], B);
  expect(r.byRoad).toBe(false);
  expect(r.coordinates).toEqual([[124.8, 10.28], B]);
});

test("getRoute without a graph is a straight line", () => {
  const r = getRoute(A, B);
  expect(r.byRoad).toBe(false);
  expect(r.coordinates).toHaveLength(2);
});

test("getRoute uses the road graph when loaded", () => {
  setRoadGraph(buildGraph(square));
  const r = getRoute([124.8, 10.3001], [124.81, 10.3001]);
  expect(r.byRoad).toBe(true);
  expect(r.coordinates.length).toBeGreaterThan(2);
});

test("ends in disconnected road pieces return no route", () => {
  const g = buildGraph([
    ...square,
    { cls: 2, nodeIds: [90, 91], coords: [[124.83, 10.3], [124.831, 10.3]] },
  ]);
  expect(createRouter(g).route([124.8, 10.3001], [124.8305, 10.3001])).toBeNull();
});

test("same edge, walking backwards along it", () => {
  const r = createRouter(buildGraph(square)).route([124.806, 10.3001], [124.804, 10.3001]);
  expect(r!.distanceM).toBeLessThan(400);
  expect(r!.coordinates[0]).toEqual([124.806, 10.3001]);
});
