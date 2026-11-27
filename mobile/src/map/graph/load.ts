import { Asset } from "expo-asset";
import { File } from "expo-file-system";
import { decodeGraph, type RoadGraph } from "./format";

// The bundled offline road graph for the app's Leyte area.
// Rebuild with: node scripts/build-road-graph.mjs <philippines.osm.pbf> assets/map/region8-roads.bin

let graphPromise: Promise<RoadGraph> | null = null;

export function loadRoadGraph(): Promise<RoadGraph> {
  graphPromise ??= (async () => {
    const asset = Asset.fromModule(require("../../../assets/map/region8-roads.bin"));
    await asset.downloadAsync();
    if (!asset.localUri) throw new Error("Road graph file could not be loaded");
    const buf = await new File(asset.localUri).arrayBuffer();
    return decodeGraph(new Uint8Array(buf));
  })();
  graphPromise.catch(() => {
    graphPromise = null; // let the next call try again
  });
  return graphPromise;
}
