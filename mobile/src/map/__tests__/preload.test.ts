const mockSetCache = jest.fn((_n: number) => Promise.resolve());
const mockTiles = jest.fn();
jest.mock("@maplibre/maplibre-react-native", () => ({
  OfflineManager: { setMaximumAmbientCacheSize: (n: number) => mockSetCache(n) },
}));
jest.mock("../tiles", () => ({ getOfflineTilesUrl: () => mockTiles() }));
const mockGlyphs = jest.fn(() => Promise.resolve("file:///g/{fontstack}/{range}.pbf"));
jest.mock("../glyphs", () => ({ getGlyphsUrl: () => mockGlyphs() }));
const mockLoadGraph = jest.fn();
const mockSetGraph = jest.fn();
jest.mock("../graph/load", () => ({ loadRoadGraph: () => mockLoadGraph() }));
jest.mock("../route", () => ({ setRoadGraph: (g: unknown) => mockSetGraph(g) }));

import { configureMapCache, preloadMapData } from "../preload";

test("preloadMapData starts loading the tiles and swallows errors", async () => {
  mockTiles.mockRejectedValue(new Error("nope"));
  mockLoadGraph.mockRejectedValue(new Error("nope"));
  expect(() => preloadMapData()).not.toThrow();
  await Promise.resolve();
  expect(mockTiles).toHaveBeenCalledTimes(1);
  expect(mockGlyphs).toHaveBeenCalledTimes(1); // the label font is warmed up too
});

test("configureMapCache sets a 100 MB cache once", () => {
  configureMapCache();
  configureMapCache();
  expect(mockSetCache).toHaveBeenCalledTimes(1);
  expect(mockSetCache).toHaveBeenCalledWith(100 * 1024 * 1024);
});

test("preloadMapData installs the road graph when it loads", async () => {
  mockTiles.mockResolvedValue("pmtiles://x");
  mockLoadGraph.mockResolvedValue("GRAPH");
  preloadMapData();
  await new Promise((r) => setTimeout(r, 0));
  expect(mockSetGraph).toHaveBeenCalledWith("GRAPH");
});
