import {
  bearingDegrees,
  compassPoint,
  describeLeg,
  distanceMeters,
  formatDistance,
  type LngLat,
} from "../geo";

const hilongos: LngLat = [124.7495, 10.3733];
const bato: LngLat = [124.7908, 10.3283];

test("distanceMeters Hilongos→Bato ≈ 6.7 km", () => {
  expect(distanceMeters(hilongos, bato)).toBeGreaterThan(6500);
  expect(distanceMeters(hilongos, bato)).toBeLessThan(6900);
});

test("bearing due north is 0, due east is 90", () => {
  expect(bearingDegrees([124.8, 10.3], [124.8, 10.4])).toBeCloseTo(0, 1);
  expect(bearingDegrees([124.8, 10.3], [124.9, 10.3])).toBeCloseTo(90, 0);
});

test("bearing is normalized to [0, 360)", () => {
  const westish = bearingDegrees([124.9, 10.3], [124.8, 10.3]);
  expect(westish).toBeGreaterThanOrEqual(0);
  expect(westish).toBeCloseTo(270, 0);
});

test("compassPoint sectors", () => {
  expect(compassPoint(0)).toEqual({ name: "north", arrow: "↑" });
  expect(compassPoint(22)).toEqual({ name: "north", arrow: "↑" });
  expect(compassPoint(23)).toEqual({ name: "northeast", arrow: "↗" });
  expect(compassPoint(350)).toEqual({ name: "north", arrow: "↑" });
  expect(compassPoint(225)).toEqual({ name: "southwest", arrow: "↙" });
});

test("formatDistance", () => {
  expect(formatDistance(846)).toBe("850 m");
  expect(formatDistance(997)).toBe("1.0 km");
  expect(formatDistance(2440)).toBe("2.4 km");
});

test("describeLeg far", () => {
  expect(describeLeg(hilongos, bato)).toEqual({
    distanceText: "6.7 km",
    directionText: "head southeast ↘",
  });
});

test("describeLeg under 30 m says You're here", () => {
  expect(describeLeg([124.8, 10.3], [124.8001, 10.3001])).toEqual({
    distanceText: "You're here",
    directionText: null,
  });
});

test("distanceToPolylineM: distance to the nearest segment", () => {
  const { distanceToPolylineM } = require("../geo");
  const line = [[124.8, 10.3], [124.81, 10.3], [124.81, 10.31]];
  expect(distanceToPolylineM([124.805, 10.3], line)).toBeLessThan(0.01);
  expect(distanceToPolylineM([124.805, 10.30045], line)).toBeCloseTo(50, -1); // 50 m north of the first leg
  expect(distanceToPolylineM([124.8109, 10.305], line)).toBeCloseTo(98, -1); // ~98 m west of the second leg
  expect(distanceToPolylineM([124.8, 10.3], [[124.8, 10.3]])).toBe(0); // single point
});
