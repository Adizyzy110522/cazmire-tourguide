import { buildGraph, type Way } from "../graph/format";
import { createRouter, type RoadRoute } from "../graph/router";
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
  const r = createRouter(buildGraph(square)).route([124.8, 10.3001], [124.81, 10.3001]) as RoadRoute;
  expect("fail" in r).toBe(false);
  // goes up through D and C (lat 10.31), not straight along lat 10.30
  expect(r.coordinates.some(([, lat]) => Math.abs(lat - 10.31) < 1e-9)).toBe(true);
  expect(r.distanceM).toBeGreaterThan(3000);
});

test("router uses the footpath when it is the only sensible way", () => {
  // both ends sit mid-way along A–B: walking 200 m beats driving 3 km
  const r = createRouter(buildGraph(square)).route([124.804, 10.3001], [124.806, 10.3001]) as RoadRoute;
  expect("fail" in r).toBe(false);
  expect(r.distanceM).toBeLessThan(400);
});

test("route touches both pins", () => {
  const from: LngLat = [124.8002, 10.3004];
  const to: LngLat = [124.8098, 10.3003];
  const r = createRouter(buildGraph(square)).route(from, to) as RoadRoute;
  expect(r.coordinates[0]).toEqual(from);
  expect(r.coordinates.at(-1)).toEqual(to);
});

test("a point 2 km from the nearest road still snaps to it", () => {
  const from: LngLat = [124.8, 10.28]; // ~2.2 km south of A
  const r = createRouter(buildGraph(square)).route(from, B);
  expect("fail" in r).toBe(false);
  if ("fail" in r) return;
  expect(r.coordinates[0]).toEqual(from); // connector from the true point...
  expect(r.coordinates[1]).toEqual(A); // ...to the snapped point on the road
  expect(r.coordinates.at(-1)).toEqual(B);
});

test("more than 5 km from any road the router gives up: noRoad", () => {
  const r = createRouter(buildGraph(square)).route([124.8, 10.24], B); // ~6.6 km south
  expect(r).toEqual({ fail: "noRoad" });
});

test("getRoute falls back to a straight line when far from road, saying why", () => {
  setRoadGraph(buildGraph(square));
  const r = getRoute([124.8, 10.24], B);
  expect(r.byRoad).toBe(false);
  expect(r.fail).toBe("noRoad");
  expect(r.coordinates).toEqual([[124.8, 10.24], B]);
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

test("ends on road networks with no connection: noConnection", () => {
  const g = buildGraph([
    ...square,
    { cls: 2, nodeIds: [90, 91], coords: [[124.83, 10.3], [124.831, 10.3]] }, // an island's road
  ]);
  expect(createRouter(g).route([124.8, 10.3001], [124.8305, 10.3001])).toEqual({ fail: "noConnection" });
  setRoadGraph(g);
  expect(getRoute([124.8, 10.3001], [124.8305, 10.3001]).fail).toBe("noConnection");
});

test("same edge, walking backwards along it", () => {
  const r = createRouter(buildGraph(square)).route([124.806, 10.3001], [124.804, 10.3001]) as RoadRoute;
  expect(r.distanceM).toBeLessThan(400);
  expect(r.coordinates[0]).toEqual([124.806, 10.3001]);
});

test("setting the same road graph again doesn't rebuild or re-route (place page revisits)", () => {
  const { onRoadGraphChange } = require("../route");
  const g = buildGraph(square);
  const seen = jest.fn();
  const off = onRoadGraphChange(seen);
  setRoadGraph(g);
  setRoadGraph(g);
  expect(seen).toHaveBeenCalledTimes(1);
  off();
});

test("ends on unconnected networks answer at once, without searching the whole network", () => {
  // a 150×150 street grid (22,500 junctions) and a separate island road
  const ways: Way[] = [];
  const id = (i: number, j: number) => i * 1000 + j + 1;
  const at = (i: number, j: number): LngLat => [124.0 + i * 0.002, 11.0 + j * 0.002];
  for (let i = 0; i < 150; i++)
    for (let j = 0; j < 150; j++) {
      if (i + 1 < 150) ways.push({ cls: 2, nodeIds: [id(i, j), id(i + 1, j)], coords: [at(i, j), at(i + 1, j)] });
      if (j + 1 < 150) ways.push({ cls: 2, nodeIds: [id(i, j), id(i, j + 1)], coords: [at(i, j), at(i, j + 1)] });
    }
  ways.push({ cls: 2, nodeIds: [900001, 900002], coords: [[124.35, 11.0], [124.351, 11.0]] });
  const r = createRouter(buildGraph(ways));
  const t0 = Date.now();
  expect(r.route([124.001, 11.001], [124.3505, 11.0001])).toEqual({ fail: "noConnection" });
  expect(Date.now() - t0).toBeLessThan(100);
});
