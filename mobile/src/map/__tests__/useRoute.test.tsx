import { act, renderHook, waitFor } from "@testing-library/react-native";
import type { LngLat } from "../geo";
import { useRoute } from "../useRoute";

const to: LngLat = [124.81, 10.3];
const start: LngLat = [124.8, 10.3];
// ~0.00009° latitude ≈ 10 m; ~0.00027° ≈ 30 m
const moved10m: LngLat = [124.8, 10.30009];
const moved30m: LngLat = [124.8, 10.30027];

test("null without a position", async () => {
  const { result } = await renderHook(() => useRoute(null, to));
  expect(result.current).toBeNull();
});

test("recomputes only after moving more than 25 m", async () => {
  const { result, rerender } = await renderHook(({ from }: { from: LngLat }) => useRoute(from, to), {
    initialProps: { from: start },
  });
  await waitFor(() => expect(result.current).not.toBeNull());
  const first = result.current;

  await rerender({ from: moved10m });
  expect(result.current).toBe(first);

  await rerender({ from: moved30m });
  await waitFor(() => expect(result.current).not.toBe(first));
  expect(result.current!.coordinates[0]).toEqual(moved30m);
});

test("recomputes when the road graph finishes loading", async () => {
  const { buildGraph } = require("../graph/format");
  const { setRoadGraph } = require("../route");
  const graph = buildGraph([
    { cls: 0, nodeIds: [1, 2], coords: [[124.8, 10.3001], [124.81, 10.3001]] },
  ]);
  const { result } = await renderHook(() => useRoute(start, to));
  await waitFor(() => expect(result.current?.byRoad).toBe(false));
  await act(async () => setRoadGraph(graph));
  await waitFor(() => expect(result.current?.byRoad).toBe(true));
  await act(async () => setRoadGraph(null));
});
