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

describe("phoneHeading: where the top edge of the phone points", () => {
  const { phoneHeading } = require("../heading");
  const d = Math.PI / 180;
  const near = (a: number | null, b: number) =>
    expect(Math.abs(((((a ?? NaN) - b) % 360) + 540) % 360 - 180)).toBeLessThan(0.5);

  // expo-sensors (Android): alpha = −azimuth, beta = −pitch, gamma = roll
  test("flat, top edge to the north", () => near(phoneHeading(0, 0, 0), 0));
  test("flat, top edge to the east", () => near(phoneHeading(-90 * d, 0, 0), 90));
  test("flat, top edge to the southwest", () => near(phoneHeading(-225 * d, 0, 0), 225));
  test("held upright facing north (screen toward you)", () => near(phoneHeading(0, 90 * d, 0), 0));
  test("held upright facing west", () => near(phoneHeading(90 * d, 90 * d, 0), 270));
  test("tilted 45° toward you, facing south", () => near(phoneHeading(180 * d, 45 * d, 0), 180));
  test("flat but rolled sideways 30°: still the top edge", () => near(phoneHeading(-90 * d, 0, 30 * d), 90));
});

test("unwrapAngle continues across north instead of jumping back", () => {
  const { unwrapAngle } = require("../heading");
  expect(unwrapAngle(350, 10)).toBe(370);
  expect(unwrapAngle(370, 350)).toBe(350);
  expect(unwrapAngle(-5, 350)).toBe(-10);
  expect(unwrapAngle(720, 90)).toBe(810);
});

describe("review fixes", () => {
  const { phoneHeading, headingFromGravityMag } = require("../heading");
  const d = Math.PI / 180;
  const near = (a: number | null, b: number) =>
    expect(Math.abs(((((a ?? NaN) - b) % 360) + 540) % 360 - 180)).toBeLessThan(0.5);

  test("top edge tipped down 60° (facing north) doesn't flip to south", () => near(phoneHeading(0, -60 * d, 0), 0));

  // No gyroscope: gravity (accelerometer, in g) + magnetic field (µT), Android device axes.
  // Earth's field points north and down (~20 µT north, ~40 µT down here).
  test("no-gyro fallback: flat, top edge north", () => near(headingFromGravityMag([0, 0, 1], [0, 20, -40]), 0));
  test("no-gyro fallback: flat, top edge east", () => near(headingFromGravityMag([0, 0, 1], [-20, 0, -40]), 90));
  test("no-gyro fallback: upright facing north", () => near(headingFromGravityMag([0, 1, 0], [0, -40, -20]), 0));
  test("no-gyro fallback: upright facing east", () => near(headingFromGravityMag([0, 1, 0], [-20, -40, 0]), 90)); // X points south
  test("no-gyro fallback: free fall / no field gives null", () => expect(headingFromGravityMag([0, 0, 0], [0, 20, -40])).toBeNull());
});
