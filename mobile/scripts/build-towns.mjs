// Builds the offline town boundaries (assets/map/region8-towns.json) used for
// "You are in <town>, <province>": every city/municipality touching the
// Region 8 box, tagged with its province, simplified and rounded.
//
// Source: geoBoundaries (gbOpen PHL, from NAMRIA / PSA / OCHA Philippines),
// CC BY 3.0 IGO. OpenStreetMap's municipal boundaries for Region 8 are
// incomplete (e.g. Maasin, Sogod, Borongan, Naval have none).
//   ADM3 (municipalities): .../gbOpen/PHL/ADM3/geoBoundaries-PHL-ADM3_simplified.geojson
//   ADM2 (provinces):      .../gbOpen/PHL/ADM2/geoBoundaries-PHL-ADM2_simplified.geojson
//   (links from https://www.geoboundaries.org/api/current/gbOpen/PHL/ADM3/ and /ADM2/)
//
//   node scripts/build-towns.mjs <ADM3.geojson> <ADM2.geojson> [out.json]
import { readFileSync, writeFileSync } from "node:fs";

const [adm3File, adm2File, output = "assets/map/region8-towns.json"] = process.argv.slice(2);
if (!adm3File || !adm2File || !output.endsWith("towns.json")) {
  console.error("usage: node scripts/build-towns.mjs <ADM3.geojson> <ADM2.geojson> [out-towns.json]");
  process.exit(1);
}

const BOX = [124.0, 9.9, 126.1, 12.65]; // src/map/bounds.ts REGION_BOUNDS
const SIMPLIFY_DEG = 0.0003; // ~33 m
const round5 = (x) => Math.round(x * 1e5) / 1e5;

const load = (f) => JSON.parse(readFileSync(f, "utf8")).features;
/** GeoJSON Polygon | MultiPolygon → list of polygons (outer ring, then holes). */
const polygonsOf = (g) => (g.type === "Polygon" ? [g.coordinates] : g.type === "MultiPolygon" ? g.coordinates : []);

function inRing(p, ring) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i];
    const [xj, yj] = ring[j];
    if (yi > p[1] !== yj > p[1] && p[0] < ((xj - xi) * (p[1] - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}
const inPolys = (p, polys) => polys.some(([o, ...holes]) => inRing(p, o) && !holes.some((h) => inRing(p, h)));

function bbox(polys) {
  const b = [Infinity, Infinity, -Infinity, -Infinity];
  for (const [o] of polys)
    for (const [x, y] of o) {
      b[0] = Math.min(b[0], x);
      b[1] = Math.min(b[1], y);
      b[2] = Math.max(b[2], x);
      b[3] = Math.max(b[3], y);
    }
  return b;
}
const overlapsBox = (b) => b[0] <= BOX[2] && b[2] >= BOX[0] && b[1] <= BOX[3] && b[3] >= BOX[1];

/** Douglas–Peucker; keeps the ring closed and at least a triangle. */
function simplify(pts, tol) {
  if (pts.length <= 4) return pts;
  const keep = new Uint8Array(pts.length);
  keep[0] = keep[pts.length - 1] = 1;
  const stack = [[0, pts.length - 1]];
  while (stack.length) {
    const [a, b] = stack.pop();
    const [ax, ay] = pts[a];
    const [bx, by] = pts[b];
    const dx = bx - ax;
    const dy = by - ay;
    const len = Math.hypot(dx, dy);
    let worst = -1;
    let at = -1;
    for (let i = a + 1; i < b; i++) {
      // distance to the chord (or to the point, when the chord has no length: closed ring)
      const d =
        len > 0
          ? Math.abs(dy * pts[i][0] - dx * pts[i][1] + bx * ay - by * ax) / len
          : Math.hypot(pts[i][0] - ax, pts[i][1] - ay);
      if (d > worst) [worst, at] = [d, i];
    }
    if (worst > tol) {
      keep[at] = 1;
      stack.push([a, at], [at, b]);
    }
  }
  const out = pts.filter((_, i) => keep[i]);
  return out.length >= 4 ? out : pts;
}

const provinces = load(adm2File)
  .map((f) => ({ name: f.properties.shapeName, polys: polygonsOf(f.geometry) }))
  .filter((p) => p.polys.length && overlapsBox(bbox(p.polys)));
console.log(`provinces near the region: ${provinces.map((p) => p.name).join(", ")}`);

const towns = [];
for (const f of load(adm3File)) {
  const polys = polygonsOf(f.geometry);
  if (!polys.length) continue;
  const b = bbox(polys);
  if (!overlapsBox(b)) continue;
  // province by majority vote of sampled boundary vertices, nudged 1% toward
  // the bbox centre (vertices on a shared border are ambiguous)
  const cx = (b[0] + b[2]) / 2;
  const cy = (b[1] + b[3]) / 2;
  const votes = new Map();
  for (const [outer] of polys) {
    const step = Math.max(1, Math.floor(outer.length / 25));
    for (let i = 0; i < outer.length; i += step) {
      const p = [outer[i][0] + (cx - outer[i][0]) * 0.01, outer[i][1] + (cy - outer[i][1]) * 0.01];
      const pv = provinces.find((x) => inPolys(p, x.polys));
      if (pv) votes.set(pv.name, (votes.get(pv.name) ?? 0) + 1);
    }
  }
  const province = [...votes].sort((x, y) => y[1] - x[1])[0]?.[0] ?? "";
  towns.push({
    n: f.properties.shapeName,
    p: province,
    b: b.map(round5),
    r: polys.map((poly) => poly.map((ring) => simplify(ring, SIMPLIFY_DEG).flatMap(([x, y]) => [round5(x), round5(y)]))),
  });
}
towns.sort((a, b) => a.n.localeCompare(b.n));
const json = JSON.stringify(towns);
writeFileSync(output, json);
const byProv = {};
for (const t of towns) byProv[t.p || "(none)"] = (byProv[t.p || "(none)"] ?? 0) + 1;
console.log(byProv);
console.log(`${towns.length} towns -> ${output} (${(json.length / 1024).toFixed(0)} KB)`);
