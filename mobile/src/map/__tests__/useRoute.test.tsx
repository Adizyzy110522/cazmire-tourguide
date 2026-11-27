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

// The route runs east from start to `to` (straight line: no graph loaded).
// ~0.00009° ≈ 10 m.
const along100m: LngLat = [124.80091, 10.3]; // on the line, 100 m further
const along250m: LngLat = [124.80228, 10.3];
const off30m: LngLat = [124.8, 10.30027];
const off60m: LngLat = [124.8, 10.30054];

async function routed() {
  const hook = await renderHook(({ from }: { from: LngLat }) => useRoute(from, to), {
    initialProps: { from: start },
  });
  await waitFor(() => expect(hook.result.current).not.toBeNull());
  return { ...hook, first: hook.result.current };
}

test("walking along the drawn route doesn't recompute it", async () => {
  const { result, rerender, first } = await routed();
  await rerender({ from: along100m });
  await rerender({ from: off30m });
  await act(async () => {
    await new Promise((r) => setTimeout(r, 20)); // let any deferred recompute land
  });
  expect(result.current).toBe(first);
});

test("leaving a road route by more than 40 m recomputes it", async () => {
  const { buildGraph } = require("../graph/format");
  const { setRoadGraph } = require("../route");
  await act(async () =>
    setRoadGraph(buildGraph([{ cls: 0, nodeIds: [1, 2], coords: [[124.79, 10.3], [124.82, 10.3]] }])),
  );
  try {
    const { result, rerender, first } = await routed();
    expect(first!.byRoad).toBe(true);
    await rerender({ from: off60m });
    await waitFor(() => expect(result.current).not.toBe(first));
    expect(result.current!.coordinates[0]).toEqual(off60m);
  } finally {
    await act(async () => setRoadGraph(null));
  }
});

test("a straight-line fallback isn't recomputed for straying off it (only every 200 m)", async () => {
  const { result, rerender, first } = await routed();
  expect(first!.byRoad).toBe(false);
  await rerender({ from: off60m });
  await act(async () => {
    await new Promise((r) => setTimeout(r, 20));
  });
  expect(result.current).toBe(first);
});

test("recomputes after 200 m of progress so the distance stays current", async () => {
  const { result, rerender, first } = await routed();
  await rerender({ from: along250m });
  await waitFor(() => expect(result.current).not.toBe(first));
  expect(result.current!.distanceM).toBeLessThan(first!.distanceM);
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
