import { OfflineManager } from "@maplibre/maplibre-react-native";
import { getOfflineTilesUrl } from "./tiles";
import { getGlyphsUrl } from "./glyphs";
import { loadRoadGraph } from "./graph/load";
import { setRoadGraph } from "./route";

/** Start loading the offline map and road graph before the map opens (call on the place page). */
export function preloadMapData(): void {
  getOfflineTilesUrl().catch(() => {}); // the modal retries and shows any error
  getGlyphsUrl().catch(() => {}); // labels are optional
  loadRoadGraph()
    .then(setRoadGraph)
    .catch(() => {}); // without it, routes fall back to a straight line
}

const AMBIENT_CACHE_BYTES = 100 * 1024 * 1024;
let cacheConfigured = false;

/** Bigger HTTP tile cache so revisited satellite areas load instantly. */
export function configureMapCache(): void {
  if (cacheConfigured) return;
  cacheConfigured = true;
  OfflineManager.setMaximumAmbientCacheSize(AMBIENT_CACHE_BYTES).catch(() => {});
}
