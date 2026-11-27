import { headingLabel, smoothHeading } from "../heading";

test("smoothHeading wraps across north instead of swinging through south", () => {
  const s = smoothHeading(350, 10, 0.5);
  expect(s < 0.1 || s > 359.9).toBe(true);
});

test("smoothHeading first value passes through", () => {
  expect(smoothHeading(null, 90)).toBe(90);
});

test("smoothHeading moves part way toward the target", () => {
  expect(smoothHeading(0, 90, 0.25)).toBeCloseTo(22.5, 0);
});

test("smoothHeading stays in [0, 360)", () => {
  const s = smoothHeading(5, 340, 0.5);
  expect(s).toBeGreaterThanOrEqual(0);
  expect(s).toBeLessThan(360);
});

test("headingLabel", () => {
  expect(headingLabel(47)).toBe("NE 47°");
  expect(headingLabel(359.6)).toBe("N 0°");
  expect(headingLabel(180)).toBe("S 180°");
  expect(headingLabel(null)).toBe("--°");
});
