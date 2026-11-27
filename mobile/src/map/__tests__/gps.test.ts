import { GPS_STATUS_TEXT, gpsQuality, gpsStatus } from "../gps";

const T = 1_000_000;

test("good: ≤20 m and fresh", () => expect(gpsQuality(12, T - 2000, T)).toBe("good"));
test("unstable by accuracy", () => expect(gpsQuality(35, T - 1000, T)).toBe("unstable"));
test("unstable by age", () => expect(gpsQuality(10, T - 8000, T)).toBe("unstable"));
test("low by accuracy", () => expect(gpsQuality(80, T - 1000, T)).toBe("low"));
test("low by age", () => expect(gpsQuality(10, T - 16000, T)).toBe("low"));
test("none without fix", () => expect(gpsQuality(null, null, T)).toBe("none"));
test("fix without accuracy is judged by age only", () =>
  expect(gpsQuality(null, T - 1000, T)).toBe("unstable"));

test("searching within 30 s", () =>
  expect(gpsStatus({ quality: "none", denied: false, activeSince: T - 10000, now: T })).toBe("searching"));
test("failed after 30 s without fix", () =>
  expect(gpsStatus({ quality: "none", denied: false, activeSince: T - 31000, now: T })).toBe("failed"));
test("failed when denied", () =>
  expect(gpsStatus({ quality: "good", denied: true, activeSince: T, now: T })).toBe("failed"));
test("failed when low", () =>
  expect(gpsStatus({ quality: "low", denied: false, activeSince: T, now: T })).toBe("failed"));
test("located / unstable map through", () => {
  expect(gpsStatus({ quality: "good", denied: false, activeSince: T, now: T })).toBe("located");
  expect(gpsStatus({ quality: "unstable", denied: false, activeSince: T, now: T })).toBe("unstable");
});

test("status copy", () =>
  expect(GPS_STATUS_TEXT).toEqual({
    searching: "GPS · SEARCHING",
    located: "GPS · LOCATED",
    unstable: "GPS · UNSTABLE",
    failed: "GPS · FAILED TO LOCATE",
  }));
