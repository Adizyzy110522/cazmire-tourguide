const mockDownloadAsync = jest.fn();

jest.mock("expo-asset", () => ({
  Asset: {
    fromModule: () => ({
      downloadAsync: mockDownloadAsync,
      localUri: "file:///data/user/0/app/cache/leyte.pmtiles",
    }),
  },
}));

import { getOfflineTilesUrl, TILE_FORMAT } from "../tiles";

test("getOfflineTilesUrl prefixes the local file with pmtiles://", async () => {
  mockDownloadAsync.mockResolvedValue(undefined);
  expect(TILE_FORMAT).toBe("pmtiles");
  await expect(getOfflineTilesUrl()).resolves.toBe(
    "pmtiles://file:///data/user/0/app/cache/leyte.pmtiles",
  );
});

test("getOfflineTilesUrl copies the asset only once", async () => {
  await getOfflineTilesUrl();
  await getOfflineTilesUrl();
  expect(mockDownloadAsync).toHaveBeenCalledTimes(1);
});
