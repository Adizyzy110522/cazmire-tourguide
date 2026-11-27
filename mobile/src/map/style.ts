import type {
  LayerSpecification,
  StyleSpecification,
} from "@maplibre/maplibre-react-native";
import { palette, type Theme } from "../theme/brand";

export const ESRI_TILE_URL =
  "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}";
export const OSM_ATTRIBUTION = "© OpenStreetMap contributors";
export const ESRI_ATTRIBUTION = [
  "Powered by Esri",
  "Source: Esri, Maxar, Earthstar Geographics, and the GIS User Community",
];

export type MapMode = "map" | "satellite";

type LineWidth = NonNullable<
  Extract<LayerSpecification, { type: "line" }>["paint"]
>["line-width"];

// Protomaps basemap layers: earth, water, landuse, buildings, roads, ...
// No symbol (text) layers: labels need glyph files, which aren't available
// offline. The place name is shown on its pin and in the card instead.
export function buildMapStyle(opts: {
  theme: Theme;
  isDark: boolean;
  mode: MapMode;
  tilesUrl: string;
}): StyleSpecification {
  const { theme, isDark, mode, tilesUrl } = opts;
  const satellite = mode === "satellite";

  const c = {
    water: isDark ? "#2A3036" : "#D9DEE2",
    park: isDark ? "#25302A" : "#E4E8DD",
    building: isDark ? "rgba(246,244,241,0.06)" : "rgba(23,23,23,0.06)",
    road: satellite
      ? "rgba(255,255,255,0.55)"
      : isDark
        ? "rgba(246,244,241,0.35)"
        : palette.charcoal,
    minorRoad: satellite
      ? "rgba(255,255,255,0.35)"
      : isDark
        ? "rgba(246,244,241,0.18)"
        : "rgba(82,82,82,0.45)",
  };

  const v = { source: "osm" } as const;
  const roadWidth = (base: number): LineWidth =>
    ["interpolate", ["exponential", 1.6], ["zoom"], 10, base * 0.4, 16, base * 4];

  const layers: LayerSpecification[] = [
    { id: "background", type: "background", paint: { "background-color": theme.background } },
  ];

  // The offline map is always drawn; in satellite mode the imagery covers it,
  // so the screen is never empty while satellite tiles stream in.
  layers.push(
    { id: "earth", type: "fill", ...v, "source-layer": "earth", paint: { "fill-color": theme.background } },
    {
      id: "parks",
      type: "fill",
      ...v,
      "source-layer": "landuse",
      filter: ["in", ["get", "kind"], ["literal", ["park", "forest", "wood", "nature_reserve", "grass", "farmland"]]],
      paint: { "fill-color": c.park },
    },
    { id: "water", type: "fill", ...v, "source-layer": "water", paint: { "fill-color": c.water } },
  );
  if (satellite) {
    layers.push({
      id: "satellite",
      type: "raster",
      source: "esri",
      paint: { "raster-fade-duration": 100 },
    });
  } else {
    layers.push({
      id: "buildings",
      type: "fill",
      ...v,
      "source-layer": "buildings",
      minzoom: 14,
      paint: { "fill-color": c.building },
    });
  }

  layers.push(
    {
      id: "roads-minor",
      type: "line",
      ...v,
      "source-layer": "roads",
      filter: ["in", ["get", "kind"], ["literal", ["minor_road", "path", "other"]]],
      minzoom: 13,
      layout: { "line-cap": "round", "line-join": "round" },
      paint: { "line-color": c.minorRoad, "line-width": roadWidth(0.6) },
    },
    {
      id: "roads-major",
      type: "line",
      ...v,
      "source-layer": "roads",
      filter: ["in", ["get", "kind"], ["literal", ["highway", "major_road", "medium_road"]]],
      layout: { "line-cap": "round", "line-join": "round" },
      paint: { "line-color": c.road, "line-width": roadWidth(1.2) },
    },
  );

  return {
    version: 8,
    sources: {
      osm: { type: "vector", url: tilesUrl, attribution: OSM_ATTRIBUTION },
      ...(satellite
        ? {
            esri: {
              type: "raster" as const,
              tiles: [ESRI_TILE_URL],
              // Esri serves 256px tiles; declaring 512 makes MapLibre fetch one
              // zoom level lower (~4x fewer downloads), slightly softer imagery.
              tileSize: 512,
              maxzoom: 19,
              attribution: ESRI_ATTRIBUTION.join(" · "),
            },
          }
        : {}),
    },
    layers,
  };
}
