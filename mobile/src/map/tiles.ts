import { Asset } from "expo-asset";

// The offline basemap: OpenStreetMap vector tiles for all of Region 8
// (bbox 124.0,9.9,126.1,12.65, zoom 0–15), cut from the Protomaps build.
// Regenerate with:
//   pmtiles extract https://build.protomaps.com/<YYYYMMDD>.pmtiles \
//     assets/map/region8.pmtiles --bbox=124.0,9.9,126.1,12.65 --maxzoom=15
export const TILE_FORMAT: "pmtiles" | "mbtiles" = "pmtiles";

let urlPromise: Promise<string> | null = null;

/** Source URL MapLibre reads the bundled tile file from (copied to local storage once). */
export function getOfflineTilesUrl(): Promise<string> {
  urlPromise ??= (async () => {
    const asset = Asset.fromModule(require("../../assets/map/region8.pmtiles"));
    await asset.downloadAsync();
    if (!asset.localUri) throw new Error("Offline map file could not be loaded");
    return `${TILE_FORMAT}://${asset.localUri}`;
  })();
  urlPromise.catch(() => {
    urlPromise = null; // let the next call try again
  });
  return urlPromise;
}
