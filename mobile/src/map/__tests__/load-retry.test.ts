const mockArrayBuffer = jest.fn();
jest.mock("expo-asset", () => ({
  Asset: { fromModule: () => ({ downloadAsync: () => Promise.resolve(), localUri: "file:///x.bin" }) },
}));
jest.mock("expo-file-system", () => ({
  File: jest.fn().mockImplementation(() => ({ arrayBuffer: () => mockArrayBuffer() })),
}));

import { buildGraph, encodeGraph } from "../graph/format";
import { loadRoadGraph } from "../graph/load";

test("loadRoadGraph retries after a failure", async () => {
  const bytes = encodeGraph(buildGraph([{ cls: 0, nodeIds: [1, 2], coords: [[124.8, 10.3], [124.81, 10.3]] }]));
  mockArrayBuffer.mockRejectedValueOnce(new Error("io")).mockResolvedValue(bytes.buffer);
  await expect(loadRoadGraph()).rejects.toThrow("io");
  await expect(loadRoadGraph()).resolves.toBeTruthy();
});
