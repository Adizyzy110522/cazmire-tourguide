import { GPS_TIP_GOOD, GPS_TIP_WEAK, nextGpsTip } from "../gpsTip";

const T = 1_000_000;

test("copy is exact", () => {
  expect(GPS_TIP_WEAK).toBe("Balhin ug laing lugar nga hawan bai");
  expect(GPS_TIP_GOOD).toBe("Nadetect na ka, dawg");
});

test("signal becomes good: the good tip for 3 s", () => {
  expect(nextGpsTip("searching", "located", null, T)).toEqual({ text: GPS_TIP_GOOD, ms: 3000, weak: false });
  expect(nextGpsTip("unstable", "located", T - 1000, T)).toEqual({ text: GPS_TIP_GOOD, ms: 3000, weak: false });
});

test("signal turns weak: the weak tip for 4 s", () => {
  expect(nextGpsTip("located", "unstable", null, T)).toEqual({ text: GPS_TIP_WEAK, ms: 4000, weak: true });
  expect(nextGpsTip("searching", "failed", null, T)).toEqual({ text: GPS_TIP_WEAK, ms: 4000, weak: true });
});

test("the weak tip shows at most once every 30 s", () => {
  expect(nextGpsTip("located", "unstable", T - 10_000, T)).toBeNull();
  expect(nextGpsTip("unstable", "failed", T - 31_000, T)).toEqual({ text: GPS_TIP_WEAK, ms: 4000, weak: true });
});

test("no change, or still searching: no tip", () => {
  expect(nextGpsTip("located", "located", null, T)).toBeNull();
  expect(nextGpsTip(null, "searching", null, T)).toBeNull();
  expect(nextGpsTip("searching", "searching", null, T)).toBeNull();
});
