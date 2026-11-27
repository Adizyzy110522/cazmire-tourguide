const mockArrayBuffer = jest.fn();
jest.mock("expo-asset", () => ({
  Asset: {
    fromModule: () => ({
      downloadAsync: () => Promise.resolve(),
      localUri: "file:///cache/leyte-roads.bin",
    }),
  },
}));
jest.mock("expo-file-system", () => ({
  File: jest.fn().mockImplementation(() => ({ arrayBuffer: () => mockArrayBuffer() })),
}));

import { buildGraph, encodeGraph } from "../graph/format";
import { loadRoadGraph } from "../graph/load";

const bytes = encodeGraph(
  buildGraph([{ cls: 0, nodeIds: [1, 2], coords: [[124.8, 10.3], [124.81, 10.3]] }]),
);

test("loadRoadGraph decodes the bundled file once", async () => {
  mockArrayBuffer.mockResolvedValue(bytes.buffer);
  const g = await loadRoadGraph();
  expect(g.edgeFrom.length).toBe(1);
  await loadRoadGraph();
  expect(mockArrayBuffer).toHaveBeenCalledTimes(1);
});
