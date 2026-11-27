import { darkTheme, lightTheme } from "../../theme/brand";
import { buildMapStyle, ESRI_ATTRIBUTION, ESRI_TILE_URL, OSM_ATTRIBUTION } from "../style";

const bg = (s: ReturnType<typeof buildMapStyle>) => {
  const layer = s.layers[0];
  return layer.type === "background" ? layer.paint?.["background-color"] : undefined;
};

test("map mode uses theme background and no esri source", () => {
  const s = buildMapStyle({ theme: lightTheme, isDark: false, mode: "map", tilesUrl: "pmtiles://x" });
  expect(bg(s)).toBe(lightTheme.background);
  expect(Object.keys(s.sources)).not.toContain("esri");
});

test("dark theme background", () => {
  const s = buildMapStyle({ theme: darkTheme, isDark: true, mode: "map", tilesUrl: "pmtiles://x" });
  expect(bg(s)).toBe(darkTheme.background);
});

test("satellite mode adds esri raster with exact url", () => {
  const s = buildMapStyle({ theme: lightTheme, isDark: false, mode: "satellite", tilesUrl: "pmtiles://x" });
  expect(s.sources.esri).toMatchObject({ type: "raster", tiles: [ESRI_TILE_URL] });
  expect(s.layers.some((l) => l.type === "raster" && l.source === "esri")).toBe(true);
});

test("offline vector source uses given url", () => {
  const s = buildMapStyle({ theme: lightTheme, isDark: false, mode: "map", tilesUrl: "pmtiles://abc" });
  expect(Object.values(s.sources)).toContainEqual(
    expect.objectContaining({ type: "vector", url: "pmtiles://abc" }),
  );
});

test("style has no text layers (no offline glyphs)", () => {
  for (const mode of ["map", "satellite"] as const) {
    const s = buildMapStyle({ theme: lightTheme, isDark: false, mode, tilesUrl: "pmtiles://x" });
    expect(s.layers.some((l) => l.type === "symbol")).toBe(false);
  }
});

test("attribution constants match required copy", () => {
  expect(ESRI_TILE_URL).toBe(
    "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
  );
  expect(OSM_ATTRIBUTION).toBe("© OpenStreetMap contributors");
  expect(ESRI_ATTRIBUTION).toEqual([
    "Powered by Esri",
    "Source: Esri, Maxar, Earthstar Geographics, and the GIS User Community",
  ]);
});

test("satellite keeps offline vector layers under the imagery", () => {
  const s = buildMapStyle({ theme: lightTheme, isDark: false, mode: "satellite", tilesUrl: "pmtiles://x" });
  const ids = s.layers.map((l) => l.id);
  expect(ids.indexOf("water")).toBeGreaterThan(-1);
  expect(ids.indexOf("water")).toBeLessThan(ids.indexOf("satellite"));
});

test("satellite raster fades fast and uses 512 tiles", () => {
  const s = buildMapStyle({ theme: lightTheme, isDark: false, mode: "satellite", tilesUrl: "pmtiles://x" });
  expect(s.sources.esri).toMatchObject({ tileSize: 512 });
  const r = s.layers.find((l) => l.id === "satellite");
  expect(r?.type === "raster" && r.paint?.["raster-fade-duration"]).toBe(100);
});
