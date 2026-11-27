const mockDownloadAsync = jest.fn();
jest.mock("expo-asset", () => ({
  Asset: {
    fromModule: () => ({
      downloadAsync: mockDownloadAsync,
      localUri: "file:///cache/leyte.pmtiles",
    }),
  },
}));

import { getOfflineTilesUrl } from "../tiles";

test("getOfflineTilesUrl retries after a failure", async () => {
  mockDownloadAsync.mockRejectedValueOnce(new Error("disk full")).mockResolvedValue(undefined);
  await expect(getOfflineTilesUrl()).rejects.toThrow("disk full");
  await expect(getOfflineTilesUrl()).resolves.toBe("pmtiles://file:///cache/leyte.pmtiles");
});
