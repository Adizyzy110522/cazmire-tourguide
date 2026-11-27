import { OfflineManager } from "@maplibre/maplibre-react-native";
import { getOfflineTilesUrl } from "./tiles";

/** Start copying the offline map file before the map opens (call on the place page). */
export function preloadMapData(): void {
  getOfflineTilesUrl().catch(() => {}); // the modal retries and shows any error
}

const AMBIENT_CACHE_BYTES = 100 * 1024 * 1024;
let cacheConfigured = false;

/** Bigger HTTP tile cache so revisited satellite areas load instantly. */
export function configureMapCache(): void {
  if (cacheConfigured) return;
  cacheConfigured = true;
  OfflineManager.setMaximumAmbientCacheSize(AMBIENT_CACHE_BYTES).catch(() => {});
}
