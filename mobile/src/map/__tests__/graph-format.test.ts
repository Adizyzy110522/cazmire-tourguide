import { distanceMeters } from "../geo";
import { buildGraph, decodeGraph, encodeGraph, highwayClass, type Way } from "../graph/format";

test("highwayClass maps OSM highway tags to speed classes", () => {
  expect(highwayClass("primary")).toBe(0);
  expect(highwayClass("trunk_link")).toBe(0);
  expect(highwayClass("tertiary_link")).toBe(1);
  expect(highwayClass("secondary")).toBe(1);
  expect(highwayClass("residential")).toBe(2);
  expect(highwayClass("service")).toBe(2);
  expect(highwayClass("track")).toBe(3);
  expect(highwayClass("footway")).toBe(4);
  expect(highwayClass("steps")).toBe(4);
  expect(highwayClass("proposed")).toBeNull();
  expect(highwayClass("construction")).toBeNull();
});

// A "+" crossing: horizontal way 1-2-3 and vertical way 4-2-5 share node 2.
const plus: Way[] = [
  { cls: 2, nodeIds: [1, 2, 3], coords: [[124.80, 10.30], [124.81, 10.30], [124.82, 10.30]] },
  { cls: 0, nodeIds: [4, 2, 5], coords: [[124.81, 10.29], [124.81, 10.30], [124.81, 10.31]] },
];

const edgeGeom = (g: ReturnType<typeof buildGraph>, e: number): [number, number][] => {
  const out: [number, number][] = [];
  for (let i = 0; i < g.edgeGeomLen[e]; i++) {
    const k = g.edgeGeomStart[e] + i;
    out.push([g.geomLng[k], g.geomLat[k]]);
  }
  return out;
};

test("buildGraph splits ways at shared nodes", () => {
  const g = buildGraph(plus);
  expect(g.nodeLng.length).toBe(5);
  expect(g.edgeFrom.length).toBe(4);
  for (let e = 0; e < 4; e++) {
    const geom = edgeGeom(g, e);
    let len = 0;
    for (let i = 1; i < geom.length; i++) len += distanceMeters(geom[i - 1], geom[i]);
    expect(Math.abs(g.edgeLen[e] - len)).toBeLessThan(1);
    // edge endpoints are the graph nodes it connects
    expect(geom[0]).toEqual([g.nodeLng[g.edgeFrom[e]], g.nodeLat[g.edgeFrom[e]]]);
    expect(geom.at(-1)).toEqual([g.nodeLng[g.edgeTo[e]], g.nodeLat[g.edgeTo[e]]]);
  }
  expect(Array.from(g.edgeCls).sort()).toEqual([0, 0, 2, 2]);
});

test("an unshared middle node stays inside one edge's geometry", () => {
  const g = buildGraph([
    { cls: 2, nodeIds: [6, 7, 8], coords: [[124.8, 10.3], [124.801, 10.301], [124.802, 10.3]] },
  ]);
  expect(g.nodeLng.length).toBe(2);
  expect(g.edgeFrom.length).toBe(1);
  expect(g.edgeGeomLen[0]).toBe(3);
});

test("encode/decode round trip", () => {
  const g = buildGraph(plus);
  const d = decodeGraph(encodeGraph(g));
  expect(d.nodeLng.length).toBe(g.nodeLng.length);
  for (let i = 0; i < g.nodeLng.length; i++) {
    expect(Math.abs(d.nodeLng[i] - g.nodeLng[i])).toBeLessThan(1e-6);
    expect(Math.abs(d.nodeLat[i] - g.nodeLat[i])).toBeLessThan(1e-6);
  }
  expect(Array.from(d.edgeFrom)).toEqual(Array.from(g.edgeFrom));
  expect(Array.from(d.edgeTo)).toEqual(Array.from(g.edgeTo));
  expect(Array.from(d.edgeCls)).toEqual(Array.from(g.edgeCls));
  expect(Array.from(d.edgeGeomLen)).toEqual(Array.from(g.edgeGeomLen));
  for (let e = 0; e < g.edgeLen.length; e++) {
    expect(Math.abs(d.edgeLen[e] - g.edgeLen[e])).toBeLessThan(0.01);
  }
  for (let k = 0; k < g.geomLng.length; k++) {
    expect(Math.abs(d.geomLng[k] - g.geomLng[k])).toBeLessThan(1e-6);
  }
});

test("decodeGraph rejects a file that isn't a road graph", () => {
  expect(() => decodeGraph(new Uint8Array([1, 2, 3, 4, 5, 6, 7, 8]))).toThrow(/road graph/i);
});

test("largestComponent drops road fragments not connected to the main network", () => {
  const { largestComponent } = require("../graph/format");
  const g = buildGraph([
    ...plus, // 5 nodes, 4 edges, connected
    { cls: 2, nodeIds: [90, 91], coords: [[124.9, 10.4], [124.901, 10.4]] }, // isolated service road
  ]);
  expect(g.edgeFrom.length).toBe(5);
  const main = largestComponent(g);
  expect(main.nodeLng.length).toBe(5);
  expect(main.edgeFrom.length).toBe(4);
  // geometry and endpoints stay consistent after re-indexing
  for (let e = 0; e < main.edgeFrom.length; e++) {
    const s = main.edgeGeomStart[e];
    expect([main.geomLng[s], main.geomLat[s]]).toEqual([main.nodeLng[main.edgeFrom[e]], main.nodeLat[main.edgeFrom[e]]]);
    const z = s + main.edgeGeomLen[e] - 1;
    expect([main.geomLng[z], main.geomLat[z]]).toEqual([main.nodeLng[main.edgeTo[e]], main.nodeLat[main.edgeTo[e]]]);
  }
  expect(main.geomLng.length).toBe(8); // 4 two-point edges
});

test("keepComponents keeps every network with at least minNodes nodes", () => {
  const { keepComponents } = require("../graph/format");
  const shift = (w: Way, d: number, idOff: number): Way => ({
    ...w,
    nodeIds: w.nodeIds.map((i) => i + idOff),
    coords: w.coords.map(([x, y]) => [x + d, y] as [number, number]),
  });
  const g = buildGraph([
    ...plus,
    ...plus.map((w) => shift(w, 0.5, 100)), // a second 5-node network (another island)
    { cls: 2, nodeIds: [90, 91], coords: [[124.9, 10.4], [124.901, 10.4]] }, // 2-node fragment
  ]);
  const kept = keepComponents(g, 5);
  expect(kept.nodeLng.length).toBe(10);
  expect(kept.edgeFrom.length).toBe(8);
  for (let e = 0; e < kept.edgeFrom.length; e++) {
    const s = kept.edgeGeomStart[e];
    expect([kept.geomLng[s], kept.geomLat[s]]).toEqual([kept.nodeLng[kept.edgeFrom[e]], kept.nodeLat[kept.edgeFrom[e]]]);
  }
});
