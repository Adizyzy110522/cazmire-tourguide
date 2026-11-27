// Offline road graph: build from OSM ways, and a compact binary file format.
// No imports and only erasable TypeScript, so scripts/build-road-graph.mjs can
// import this file directly under Node's type stripping.

/** 0 fast (50 km/h) · 1 mid (40) · 2 local (25) · 3 track (15) · 4 foot (4) */
export type RoadClass = 0 | 1 | 2 | 3 | 4;
export const CLASS_SPEED_KMH: readonly number[] = [50, 40, 25, 15, 4];

const CLASSES: Record<string, RoadClass> = {
  motorway: 0, motorway_link: 0, trunk: 0, trunk_link: 0, primary: 0, primary_link: 0,
  secondary: 1, secondary_link: 1, tertiary: 1, tertiary_link: 1,
  unclassified: 2, residential: 2, living_street: 2, road: 2, service: 2,
  track: 3,
  path: 4, footway: 4, pedestrian: 4, steps: 4,
};

/** Speed class for an OSM `highway` tag, or null when it isn't routable. */
export function highwayClass(tag: string): RoadClass | null {
  return CLASSES[tag] ?? null;
}

export type Way = { cls: RoadClass; coords: [number, number][]; nodeIds: number[] };

export type RoadGraph = {
  nodeLng: Float64Array;
  nodeLat: Float64Array;
  edgeFrom: Uint32Array;
  edgeTo: Uint32Array;
  edgeLen: Float32Array;
  edgeCls: Uint8Array;
  edgeGeomStart: Uint32Array;
  edgeGeomLen: Uint16Array;
  geomLng: Float64Array;
  geomLat: Float64Array;
};

function haversine(aLng: number, aLat: number, bLng: number, bLat: number): number {
  const r = Math.PI / 180;
  const dLat = (bLat - aLat) * r;
  const dLng = (bLng - aLng) * r;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(aLat * r) * Math.cos(bLat * r) * Math.sin(dLng / 2) ** 2;
  return 2 * 6371008.8 * Math.asin(Math.sqrt(h));
}

/** Graph nodes are way ends and nodes shared by more than one way (intersections). */
export function buildGraph(ways: Way[]): RoadGraph {
  const uses = new Map<number, number>();
  for (const w of ways) for (const id of w.nodeIds) uses.set(id, (uses.get(id) ?? 0) + 1);

  const nodeIndex = new Map<number, number>();
  const nLng: number[] = [];
  const nLat: number[] = [];
  const nodeOf = (id: number, lng: number, lat: number) => {
    let i = nodeIndex.get(id);
    if (i === undefined) {
      i = nLng.length;
      nodeIndex.set(id, i);
      nLng.push(lng);
      nLat.push(lat);
    }
    return i;
  };

  const eFrom: number[] = [];
  const eTo: number[] = [];
  const eLen: number[] = [];
  const eCls: number[] = [];
  const eStart: number[] = [];
  const eGLen: number[] = [];
  const gLng: number[] = [];
  const gLat: number[] = [];

  for (const w of ways) {
    if (w.nodeIds.length < 2) continue;
    let start = 0;
    for (let i = 1; i < w.nodeIds.length; i++) {
      const last = i === w.nodeIds.length - 1;
      // split long runs too, so geometry length fits the u16 counter
      if (!last && (uses.get(w.nodeIds[i]) ?? 0) < 2 && i - start < 60000) continue;
      const from = nodeOf(w.nodeIds[start], w.coords[start][0], w.coords[start][1]);
      const to = nodeOf(w.nodeIds[i], w.coords[i][0], w.coords[i][1]);
      eFrom.push(from);
      eTo.push(to);
      eCls.push(w.cls);
      eStart.push(gLng.length);
      eGLen.push(i - start + 1);
      let len = 0;
      for (let k = start; k <= i; k++) {
        gLng.push(w.coords[k][0]);
        gLat.push(w.coords[k][1]);
        if (k > start) len += haversine(w.coords[k - 1][0], w.coords[k - 1][1], w.coords[k][0], w.coords[k][1]);
      }
      eLen.push(len);
      start = i;
    }
  }

  return {
    nodeLng: Float64Array.from(nLng),
    nodeLat: Float64Array.from(nLat),
    edgeFrom: Uint32Array.from(eFrom),
    edgeTo: Uint32Array.from(eTo),
    edgeLen: Float32Array.from(eLen),
    edgeCls: Uint8Array.from(eCls),
    edgeGeomStart: Uint32Array.from(eStart),
    edgeGeomLen: Uint16Array.from(eGLen),
    geomLng: Float64Array.from(gLng),
    geomLat: Float64Array.from(gLat),
  };
}

// ---- Binary format (little-endian) ----
// "ELRG" u16 version u16 reserved u32 nodes u32 edges u32 geomPoints
// nodes:  i32 lng·1e6, i32 lat·1e6
// edges:  u32 from, u32 to, u32 geomStart, u16 geomLen, u8 class, u8 reserved, f32 lengthM
// geom:   i32 lng·1e6, i32 lat·1e6
const MAGIC = [0x45, 0x4c, 0x52, 0x47]; // "ELRG"
const VERSION = 1;
const HEADER = 20;
const EDGE = 20;
const E6 = 1e6;

export function encodeGraph(g: RoadGraph): Uint8Array {
  const n = g.nodeLng.length;
  const m = g.edgeFrom.length;
  const p = g.geomLng.length;
  const buf = new ArrayBuffer(HEADER + n * 8 + m * EDGE + p * 8);
  const dv = new DataView(buf);
  MAGIC.forEach((b, i) => dv.setUint8(i, b));
  dv.setUint16(4, VERSION, true);
  dv.setUint32(8, n, true);
  dv.setUint32(12, m, true);
  dv.setUint32(16, p, true);
  let o = HEADER;
  for (let i = 0; i < n; i++, o += 8) {
    dv.setInt32(o, Math.round(g.nodeLng[i] * E6), true);
    dv.setInt32(o + 4, Math.round(g.nodeLat[i] * E6), true);
  }
  for (let e = 0; e < m; e++, o += EDGE) {
    dv.setUint32(o, g.edgeFrom[e], true);
    dv.setUint32(o + 4, g.edgeTo[e], true);
    dv.setUint32(o + 8, g.edgeGeomStart[e], true);
    dv.setUint16(o + 12, g.edgeGeomLen[e], true);
    dv.setUint8(o + 14, g.edgeCls[e]);
    dv.setFloat32(o + 16, g.edgeLen[e], true);
  }
  for (let k = 0; k < p; k++, o += 8) {
    dv.setInt32(o, Math.round(g.geomLng[k] * E6), true);
    dv.setInt32(o + 4, Math.round(g.geomLat[k] * E6), true);
  }
  return new Uint8Array(buf);
}

export function decodeGraph(bytes: Uint8Array): RoadGraph {
  const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const ok = bytes.byteLength >= HEADER && MAGIC.every((b, i) => dv.getUint8(i) === b);
  if (!ok || dv.getUint16(4, true) !== VERSION) throw new Error("Not an E-Laag road graph file");
  const n = dv.getUint32(8, true);
  const m = dv.getUint32(12, true);
  const p = dv.getUint32(16, true);
  const g: RoadGraph = {
    nodeLng: new Float64Array(n),
    nodeLat: new Float64Array(n),
    edgeFrom: new Uint32Array(m),
    edgeTo: new Uint32Array(m),
    edgeLen: new Float32Array(m),
    edgeCls: new Uint8Array(m),
    edgeGeomStart: new Uint32Array(m),
    edgeGeomLen: new Uint16Array(m),
    geomLng: new Float64Array(p),
    geomLat: new Float64Array(p),
  };
  let o = HEADER;
  for (let i = 0; i < n; i++, o += 8) {
    g.nodeLng[i] = dv.getInt32(o, true) / E6;
    g.nodeLat[i] = dv.getInt32(o + 4, true) / E6;
  }
  for (let e = 0; e < m; e++, o += EDGE) {
    g.edgeFrom[e] = dv.getUint32(o, true);
    g.edgeTo[e] = dv.getUint32(o + 4, true);
    g.edgeGeomStart[e] = dv.getUint32(o + 8, true);
    g.edgeGeomLen[e] = dv.getUint16(o + 12, true);
    g.edgeCls[e] = dv.getUint8(o + 14);
    g.edgeLen[e] = dv.getFloat32(o + 16, true);
  }
  for (let k = 0; k < p; k++, o += 8) {
    g.geomLng[k] = dv.getInt32(o, true) / E6;
    g.geomLat[k] = dv.getInt32(o + 4, true) / E6;
  }
  return g;
}

/** Keep only the largest connected road network. */
export function largestComponent(g: RoadGraph): RoadGraph {
  return keepComponents(g, 0, true);
}

/**
 * Keep every connected road network with at least `minNodes` nodes (islands
 * with their own roads), dropping small fragments. OSM often has short roads
 * that don't share a node with the network; snapping onto one would make
 * every route from there fail.
 */
export function keepComponents(g: RoadGraph, minNodes: number, onlyLargest = false): RoadGraph {
  const n = g.nodeLng.length;
  const m = g.edgeFrom.length;
  // union-find over edges
  const parent = new Int32Array(n);
  for (let i = 0; i < n; i++) parent[i] = i;
  const find = (x: number): number => {
    while (parent[x] !== x) {
      parent[x] = parent[parent[x]];
      x = parent[x];
    }
    return x;
  };
  for (let e = 0; e < m; e++) {
    const a = find(g.edgeFrom[e]);
    const b = find(g.edgeTo[e]);
    if (a !== b) parent[a] = b;
  }
  const size = new Map<number, number>();
  for (let i = 0; i < n; i++) size.set(find(i), (size.get(find(i)) ?? 0) + 1);
  let root = -1;
  let best = -1;
  for (const [r, s] of size) if (s > best) [root, best] = [r, s];
  const keep = (i: number) => {
    const r = find(i);
    return onlyLargest ? r === root : (size.get(r) ?? 0) >= minNodes;
  };

  const newIndex = new Int32Array(n).fill(-1);
  const nLng: number[] = [];
  const nLat: number[] = [];
  for (let i = 0; i < n; i++)
    if (keep(i)) {
      newIndex[i] = nLng.length;
      nLng.push(g.nodeLng[i]);
      nLat.push(g.nodeLat[i]);
    }

  const eFrom: number[] = [];
  const eTo: number[] = [];
  const eLen: number[] = [];
  const eCls: number[] = [];
  const eStart: number[] = [];
  const eGLen: number[] = [];
  const gLng: number[] = [];
  const gLat: number[] = [];
  for (let e = 0; e < m; e++) {
    if (newIndex[g.edgeFrom[e]] < 0) continue;
    eFrom.push(newIndex[g.edgeFrom[e]]);
    eTo.push(newIndex[g.edgeTo[e]]);
    eLen.push(g.edgeLen[e]);
    eCls.push(g.edgeCls[e]);
    eStart.push(gLng.length);
    eGLen.push(g.edgeGeomLen[e]);
    for (let k = g.edgeGeomStart[e]; k < g.edgeGeomStart[e] + g.edgeGeomLen[e]; k++) {
      gLng.push(g.geomLng[k]);
      gLat.push(g.geomLat[k]);
    }
  }
  return {
    nodeLng: Float64Array.from(nLng),
    nodeLat: Float64Array.from(nLat),
    edgeFrom: Uint32Array.from(eFrom),
    edgeTo: Uint32Array.from(eTo),
    edgeLen: Float32Array.from(eLen),
    edgeCls: Uint8Array.from(eCls),
    edgeGeomStart: Uint32Array.from(eStart),
    edgeGeomLen: Uint16Array.from(eGLen),
    geomLng: Float64Array.from(gLng),
    geomLat: Float64Array.from(gLat),
  };
}
