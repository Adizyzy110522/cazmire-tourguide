import { getRoute } from "../route";

test("getRoute returns straight two-point line", () => {
  const r = getRoute([124.8, 10.3], [124.8, 10.4]);
  expect(r.coordinates).toEqual([
    [124.8, 10.3],
    [124.8, 10.4],
  ]);
  expect(r.distanceM).toBeCloseTo(11120, -2);
  expect(r.steps).toBeUndefined();
});
