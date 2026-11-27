const mockSetCache = jest.fn((_n: number) => Promise.resolve());
const mockTiles = jest.fn();
jest.mock("@maplibre/maplibre-react-native", () => ({
  OfflineManager: { setMaximumAmbientCacheSize: (n: number) => mockSetCache(n) },
}));
jest.mock("../tiles", () => ({ getOfflineTilesUrl: () => mockTiles() }));

import { configureMapCache, preloadMapData } from "../preload";

test("preloadMapData starts loading the tiles and swallows errors", async () => {
  mockTiles.mockRejectedValue(new Error("nope"));
  expect(() => preloadMapData()).not.toThrow();
  await Promise.resolve();
  expect(mockTiles).toHaveBeenCalledTimes(1);
});

test("configureMapCache sets a 100 MB cache once", () => {
  configureMapCache();
  configureMapCache();
  expect(mockSetCache).toHaveBeenCalledTimes(1);
  expect(mockSetCache).toHaveBeenCalledWith(100 * 1024 * 1024);
});
