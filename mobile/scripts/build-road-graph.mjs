// Builds the offline road graph (assets/map/region8-roads.bin) from an
// OpenStreetMap extract, keeping routable roads inside the app's area.
//
//   1. Download https://download.geofabrik.de/asia/philippines-latest.osm.pbf
//   2. node scripts/build-road-graph.mjs <philippines-latest.osm.pbf> assets/map/region8-roads.bin
//
// Map data © OpenStreetMap contributors (ODbL).
import { createReadStream, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { buildGraph, encodeGraph, highwayClass, keepComponents } from "../src/map/graph/format.ts";

const require = createRequire(import.meta.url);
const osmPbf = require("osm-pbf-parser");

const [input, output = "assets/map/region8-roads.bin"] = process.argv.slice(2);
if (!input) {
  console.error("usage: node scripts/build-road-graph.mjs <extract.osm.pbf> [out.bin]");
  process.exit(1);
}

// Offline area plus a small margin so roads at the edge stay connected.
const M = 0.01;
// Region 8 box (src/map/bounds.ts REGION_BOUNDS)
const [W, S, E, N] = [124.0 - M, 9.9 - M, 126.1 + M, 12.65 + M];
const inBox = (lon, lat) => lon >= W && lon <= E && lat >= S && lat <= N;

const nodes = new Map(); // OSM node id -> [lon, lat] (inside the box only)
const ways = [];
let seenNodes = 0;
let seenWays = 0;
const t0 = Date.now();

await new Promise((resolve, reject) => {
  createReadStream(input)
    .pipe(osmPbf())
    .on("data", (items) => {
      for (const it of items) {
        if (it.type === "node") {
          seenNodes++;
          if (inBox(it.lon, it.lat)) nodes.set(it.id, [it.lon, it.lat]);
        } else if (it.type === "way") {
          seenWays++;
          const cls = it.tags?.highway ? highwayClass(it.tags.highway) : null;
          if (cls === null) continue;
          if (it.tags.area === "yes" || it.tags.access === "private" || it.tags.access === "no") continue;
          // Keep runs of consecutive nodes that are inside the box.
          let run = [];
          const flush = () => {
            if (run.length >= 2) ways.push({ cls, nodeIds: run.map((r) => r[0]), coords: run.map((r) => r[1]) });
            run = [];
          };
          for (const ref of it.refs) {
            const c = nodes.get(ref);
            if (c) run.push([ref, c]);
            else flush();
          }
          flush();
        }
      }
    })
    .on("end", resolve)
    .on("error", reject);
});

console.log(
  `scanned ${seenNodes.toLocaleString()} nodes, ${seenWays.toLocaleString()} ways in ${((Date.now() - t0) / 1000).toFixed(0)} s`,
);
console.log(`kept ${nodes.size.toLocaleString()} nodes in the area, ${ways.length.toLocaleString()} road pieces`);

const full = buildGraph(ways);
// Drop small fragments; keep every real network (islands without bridges have their own).
const MIN_NETWORK_NODES = 20; // small islands keep their roads, so they answer "no road connection"
const graph = keepComponents(full, MIN_NETWORK_NODES);
console.log(`kept networks of ${MIN_NETWORK_NODES}+ nodes: ${graph.nodeLng.length.toLocaleString()} of ${full.nodeLng.length.toLocaleString()} nodes`);
const bytes = encodeGraph(graph);
writeFileSync(output, bytes);
console.log(
  `graph: ${graph.nodeLng.length.toLocaleString()} nodes, ${graph.edgeFrom.length.toLocaleString()} edges, ` +
    `${graph.geomLng.length.toLocaleString()} points -> ${output} (${(bytes.length / 1024 / 1024).toFixed(2)} MB)`,
);
