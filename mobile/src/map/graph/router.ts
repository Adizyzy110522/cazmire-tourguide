import { distanceMeters, type LngLat } from "../geo";
import { CLASS_SPEED_KMH, type RoadGraph } from "./format";

// Offline A* routing over the bundled road graph. Both ends are snapped to
// the nearest point on the nearest road; the route starts and ends exactly
// at the given points so the line touches both pins.

export type RoadRoute = { coordinates: LngLat[]; distanceM: number };
/** Why there's no road route: no road within reach, or no road links the two ends (islands). */
export type RouteFail = { fail: "noRoad" | "noConnection" };

const CELL = 0.005; // grid cell (~550 m); snapping searches outward ring by ring
const SNAP_MAX_M = 5000;
const CELL_MIN_M = CELL * 111_320 * Math.cos(13 * (Math.PI / 180)); // narrowest cell in the region
const MAX_SPEED_MS = Math.max(...CLASS_SPEED_KMH) / 3.6;
const RAD = Math.PI / 180;

type Snap = { edge: number; seg: number; point: LngLat; along: number };


class MinHeap {
  private ids: number[] = [];
  private keys: number[] = [];
  get size() {
    return this.ids.length;
  }
  push(id: number, key: number) {
    const { ids, keys } = this;
    let i = ids.length;
    ids.push(id);
    keys.push(key);
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (keys[p] <= key) break;
      ids[i] = ids[p];
      keys[i] = keys[p];
      i = p;
    }
    ids[i] = id;
    keys[i] = key;
  }
  pop(): [number, number] {
    const { ids, keys } = this;
    const top: [number, number] = [ids[0], keys[0]];
    const lastId = ids.pop()!;
    const lastKey = keys.pop()!;
    if (ids.length) {
      let i = 0;
      for (;;) {
        const l = 2 * i + 1;
        if (l >= ids.length) break;
        const r = l + 1;
        const c = r < ids.length && keys[r] < keys[l] ? r : l;
        if (keys[c] >= lastKey) break;
        ids[i] = ids[c];
        keys[i] = keys[c];
        i = c;
      }
      ids[i] = lastId;
      keys[i] = lastKey;
    }
    return top;
  }
}

export function createRouter(g: RoadGraph) {
  const nNodes = g.nodeLng.length;
  const nEdges = g.edgeFrom.length;
  const pt = (k: number): LngLat => [g.geomLng[k], g.geomLat[k]];
  const speed = (e: number) => CLASS_SPEED_KMH[g.edgeCls[e]] / 3.6;
  const edgeTime = new Float32Array(nEdges); // seconds to drive each edge
  for (let e = 0; e < nEdges; e++) edgeTime[e] = g.edgeLen[e] / speed(e);

  // Adjacency (undirected; one-way is ignored by design).
  const deg = new Uint32Array(nNodes + 1);
  for (let e = 0; e < nEdges; e++) {
    deg[g.edgeFrom[e] + 1]++;
    deg[g.edgeTo[e] + 1]++;
  }
  for (let i = 0; i < nNodes; i++) deg[i + 1] += deg[i];
  const adj = new Uint32Array(nEdges * 2);
  const fill = deg.slice(0, nNodes);
  for (let e = 0; e < nEdges; e++) {
    adj[fill[g.edgeFrom[e]]++] = e;
    adj[fill[g.edgeTo[e]]++] = e;
  }

  // Spatial grid (dense, CSR layout) of edges by the cells their segments
  // cover. Built in two passes over typed arrays: fast even for the region.
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (let k = 0; k < g.geomLng.length; k++) {
    const x = Math.floor(g.geomLng[k] / CELL);
    const y = Math.floor(g.geomLat[k] / CELL);
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
  }
  const cols = Math.max(0, maxX - minX + 1);
  const rows = Math.max(0, maxY - minY + 1);
  const nCells = cols * rows;
  const cellStart = new Uint32Array(nCells + 1);
  const lastEdge = new Int32Array(nCells);
  const eachCell = (visit: (cell: number, e: number) => void) => {
    lastEdge.fill(-1);
    for (let e = 0; e < nEdges; e++) {
      const s = g.edgeGeomStart[e];
      for (let k = s; k < s + g.edgeGeomLen[e] - 1; k++) {
        const x0 = Math.floor(Math.min(g.geomLng[k], g.geomLng[k + 1]) / CELL) - minX;
        const x1 = Math.floor(Math.max(g.geomLng[k], g.geomLng[k + 1]) / CELL) - minX;
        const y0 = Math.floor(Math.min(g.geomLat[k], g.geomLat[k + 1]) / CELL) - minY;
        const y1 = Math.floor(Math.max(g.geomLat[k], g.geomLat[k + 1]) / CELL) - minY;
        for (let cx = x0; cx <= x1; cx++)
          for (let cy = y0; cy <= y1; cy++) {
            const cell = cy * cols + cx;
            if (lastEdge[cell] === e) continue; // each edge once per cell
            lastEdge[cell] = e;
            visit(cell, e);
          }
      }
    }
  };
  eachCell((cell) => cellStart[cell + 1]++);
  for (let i = 0; i < nCells; i++) cellStart[i + 1] += cellStart[i];
  const cellEdges = new Uint32Array(cellStart[nCells]);
  const cursor = cellStart.slice(0, nCells);
  eachCell((cell, e) => {
    cellEdges[cursor[cell]++] = e;
  });

  /** Nearest point on any road within SNAP_MAX_M, with its distance along the edge. */
  function snap(p: LngLat): Snap | null {
    const kx = Math.cos(p[1] * RAD) * 111_320;
    const ky = 110_540;
    const cx = Math.floor(p[0] / CELL);
    const cy = Math.floor(p[1] / CELL);
    let best: { e: number; k: number; t: number; d: number } | null = null;
    const maxRing = Math.ceil(SNAP_MAX_M / CELL_MIN_M) + 1;
    for (let ring = 0; ring <= maxRing; ring++) {
      // every cell in this ring is at least (ring - 1) cells away from the point
      if (best && best.d <= (ring - 1) * CELL_MIN_M) break;
      for (let dx = -ring; dx <= ring; dx++)
      for (let dy = -ring; dy <= ring; dy++) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) !== ring) continue;
        const gx = cx + dx - minX;
        const gy = cy + dy - minY;
        if (gx < 0 || gy < 0 || gx >= cols || gy >= rows) continue;
        const cell = gy * cols + gx;
        for (let ci = cellStart[cell]; ci < cellStart[cell + 1]; ci++) {
          const e = cellEdges[ci];
          const s = g.edgeGeomStart[e];
          for (let k = s; k < s + g.edgeGeomLen[e] - 1; k++) {
            const ax = (g.geomLng[k] - p[0]) * kx;
            const ay = (g.geomLat[k] - p[1]) * ky;
            const vx = (g.geomLng[k + 1] - g.geomLng[k]) * kx;
            const vy = (g.geomLat[k + 1] - g.geomLat[k]) * ky;
            const vv = vx * vx + vy * vy;
            const t = vv > 0 ? Math.min(1, Math.max(0, -(ax * vx + ay * vy) / vv)) : 0;
            const d = Math.hypot(ax + t * vx, ay + t * vy);
            if (!best || d < best.d) best = { e, k, t, d };
          }
        }
      }
    }
    if (!best || best.d > SNAP_MAX_M) return null;
    const { e, k, t } = best;
    const point: LngLat = [
      g.geomLng[k] + t * (g.geomLng[k + 1] - g.geomLng[k]),
      g.geomLat[k] + t * (g.geomLat[k + 1] - g.geomLat[k]),
    ];
    let along = 0;
    for (let j = g.edgeGeomStart[e]; j < k; j++) along += distanceMeters(pt(j), pt(j + 1));
    along += distanceMeters(pt(k), point);
    return { edge: e, seg: k - g.edgeGeomStart[e], point, along };
  }

  /** Geometry from a snapped point to one end of its edge (excluding the snapped point). */
  function partialToEnd(s: Snap, toFromNode: boolean): LngLat[] {
    const start = g.edgeGeomStart[s.edge];
    const out: LngLat[] = [];
    if (toFromNode) for (let k = start + s.seg; k >= start; k--) out.push(pt(k));
    else for (let k = start + s.seg + 1; k < start + g.edgeGeomLen[s.edge]; k++) out.push(pt(k));
    return out;
  }

  /** Full edge geometry walked from `fromNode`, excluding its first point. */
  function edgeWalk(e: number, fromNode: number): LngLat[] {
    const s = g.edgeGeomStart[e];
    const n = g.edgeGeomLen[e];
    const out: LngLat[] = [];
    if (g.edgeFrom[e] === fromNode) for (let k = s + 1; k < s + n; k++) out.push(pt(k));
    else for (let k = s + n - 2; k >= s; k--) out.push(pt(k));
    return out;
  }

  function polylineLength(c: LngLat[]) {
    let d = 0;
    for (let i = 1; i < c.length; i++) d += distanceMeters(c[i - 1], c[i]);
    return d;
  }

  function finish(points: LngLat[]): RoadRoute {
    const coordinates: LngLat[] = [];
    for (const p of points) {
      const last = coordinates[coordinates.length - 1];
      if (!last || last[0] !== p[0] || last[1] !== p[1]) coordinates.push(p);
    }
    return { coordinates, distanceM: polylineLength(coordinates) };
  }

  // Road network id per node: ends on different networks (an island without
  // a bridge) can't be joined, so answer at once instead of searching.
  const net = new Int32Array(nNodes);
  for (let i = 0; i < nNodes; i++) net[i] = i;
  const find = (x: number): number => {
    while (net[x] !== x) {
      net[x] = net[net[x]];
      x = net[x];
    }
    return x;
  };
  for (let e = 0; e < nEdges; e++) {
    const a = find(g.edgeFrom[e]);
    const b = find(g.edgeTo[e]);
    if (a !== b) net[a] = b;
  }
  for (let i = 0; i < nNodes; i++) net[i] = find(i);

  // Search state, reused across routes (the region graph has ~110k nodes).
  const gCost = new Float64Array(nNodes);
  const prevEdge = new Int32Array(nNodes);
  const startSide = new Int8Array(nNodes); // which end of the start edge we left by
  const closed = new Uint8Array(nNodes);

  function route(from: LngLat, to: LngLat): RoadRoute | RouteFail {
    const s = snap(from);
    const t = snap(to);
    if (!s || !t) return { fail: "noRoad" };
    if (net[g.edgeFrom[s.edge]] !== net[g.edgeFrom[t.edge]]) return { fail: "noConnection" };

    const sLen = g.edgeLen[s.edge];
    const tLen = g.edgeLen[t.edge];
    const sSp = speed(s.edge);
    const tSp = speed(t.edge);

    // Option 1: both on the same edge — walk along it directly.
    let bestCost = Infinity;
    let bestDirect: LngLat[] | null = null;
    if (s.edge === t.edge) {
      bestCost = Math.abs(s.along - t.along) / sSp;
      const start = g.edgeGeomStart[s.edge];
      const mid: LngLat[] = [];
      if (s.along <= t.along) for (let k = start + s.seg + 1; k <= start + t.seg; k++) mid.push(pt(k));
      else for (let k = start + s.seg; k > start + t.seg; k--) mid.push(pt(k));
      bestDirect = [from, s.point, ...mid, t.point, to];
    }

    // Option 2: A* between the snapped edges' end nodes.
    gCost.fill(Infinity);
    prevEdge.fill(-1);
    startSide.fill(-1);
    closed.fill(0);
    const heap = new MinHeap();
    // Straight-line time at top speed (flat-earth distance: fast, and within
    // ~0.1% of great-circle at this scale, so the estimate stays admissible).
    const kx = Math.cos(t.point[1] * RAD) * 111_320 * 0.999;
    const ky = 110_540 * 0.999;
    const h = (n: number) =>
      Math.hypot((g.nodeLng[n] - t.point[0]) * kx, (g.nodeLat[n] - t.point[1]) * ky) / MAX_SPEED_MS;

    const seed = (n: number, c: number, side: number) => {
      if (c < gCost[n]) {
        gCost[n] = c;
        startSide[n] = side;
        heap.push(n, c + h(n));
      }
    };
    seed(g.edgeFrom[s.edge], s.along / sSp, 0);
    seed(g.edgeTo[s.edge], (sLen - s.along) / sSp, 1);

    const tFrom = g.edgeFrom[t.edge];
    const tTo = g.edgeTo[t.edge];
    const tExtra = (n: number) =>
      n === tFrom ? t.along / tSp : n === tTo ? (tLen - t.along) / tSp : Infinity;
    let endNode = -1;

    while (heap.size) {
      const [n, f] = heap.pop();
      if (closed[n]) continue;
      if (f >= bestCost) break;
      closed[n] = 1;
      const total = gCost[n] + tExtra(n);
      if (total < bestCost) {
        bestCost = total;
        endNode = n;
        bestDirect = null;
      }
      for (let i = deg[n]; i < deg[n + 1]; i++) {
        const e = adj[i];
        const m = g.edgeFrom[e] === n ? g.edgeTo[e] : g.edgeFrom[e];
        if (closed[m]) continue;
        const c = gCost[n] + edgeTime[e];
        if (c < gCost[m]) {
          gCost[m] = c;
          prevEdge[m] = e;
          startSide[m] = startSide[n];
          heap.push(m, c + h(m));
        }
      }
    }

    if (bestDirect) return finish(bestDirect);
    if (endNode < 0) return { fail: "noConnection" };

    // Rebuild: snapped start → start node → edges → end node → snapped end.
    const chain: number[] = [];
    let n = endNode;
    while (prevEdge[n] >= 0) {
      const e = prevEdge[n];
      chain.push(e);
      n = g.edgeFrom[e] === n ? g.edgeTo[e] : g.edgeFrom[e];
    }
    const startNode = n;
    chain.reverse();

    const pts: LngLat[] = [from, s.point, ...partialToEnd(s, startSide[endNode] === 0)];
    let at = startNode;
    for (const e of chain) {
      pts.push(...edgeWalk(e, at));
      at = g.edgeFrom[e] === at ? g.edgeTo[e] : g.edgeFrom[e];
    }
    // from the end node along the target edge to the snapped end
    pts.push(...partialToEnd(t, endNode === tFrom).reverse(), t.point, to);
    return finish(pts);
  }

  return { route };
}
