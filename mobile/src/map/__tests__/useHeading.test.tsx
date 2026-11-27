import { act, renderHook, waitFor } from "@testing-library/react-native";
import * as Location from "expo-location";
import { Accelerometer, DeviceMotion, Magnetometer } from "expo-sensors";
import { useHeading } from "../useHeading";

jest.mock("expo-location", () => ({ watchHeadingAsync: jest.fn() }));
jest.mock("expo-sensors", () => ({
  DeviceMotion: { isAvailableAsync: jest.fn(), setUpdateInterval: jest.fn(), addListener: jest.fn() },
  Accelerometer: { isAvailableAsync: jest.fn(), setUpdateInterval: jest.fn(), addListener: jest.fn() },
  Magnetometer: { isAvailableAsync: jest.fn(), setUpdateInterval: jest.fn(), addListener: jest.fn() },
}));

const L = Location as jest.Mocked<typeof Location>;
const M = DeviceMotion as jest.Mocked<typeof DeviceMotion>;
let fireLoc: (h: unknown) => void;
let fireMotion: (m: unknown) => void;
const removeLoc = jest.fn();
const removeMotion = jest.fn();
const d = Math.PI / 180;
const flat = (heading: number) => ({ rotation: { alpha: -heading * d, beta: 0, gamma: 0 } });
// the animated angle's current value
const angleOf = (v: unknown) => (v as { __getValue: () => number }).__getValue();

const A = Accelerometer as jest.Mocked<typeof Accelerometer>;
const G = Magnetometer as jest.Mocked<typeof Magnetometer>;
let fireAcc: (v: unknown) => void = () => {};
let fireMag: (v: unknown) => void = () => {};

beforeEach(() => {
  jest.clearAllMocks();
  M.isAvailableAsync.mockResolvedValue(true);
  A.isAvailableAsync.mockResolvedValue(false);
  G.isAvailableAsync.mockResolvedValue(false);
  A.addListener.mockImplementation((cb) => {
    fireAcc = cb as (v: unknown) => void;
    return { remove: jest.fn() } as never;
  });
  G.addListener.mockImplementation((cb) => {
    fireMag = cb as (v: unknown) => void;
    return { remove: jest.fn() } as never;
  });
  M.addListener.mockImplementation((cb) => {
    fireMotion = cb as (m: unknown) => void;
    return { remove: removeMotion } as never;
  });
  L.watchHeadingAsync.mockImplementation(async (cb) => {
    fireLoc = cb as (h: unknown) => void;
    return { remove: removeLoc };
  });
});

test("reads the phone's fused rotation sensor at display rate", async () => {
  const { result } = await renderHook(() => useHeading(true));
  await waitFor(() => expect(M.addListener).toHaveBeenCalled());
  expect(M.setUpdateInterval).toHaveBeenCalledWith(16);
  await act(async () => fireMotion(flat(90)));
  expect(result.current.heading).toBe(90);
  expect(L.watchHeadingAsync).not.toHaveBeenCalled();
});

test("no gyroscope: builds the heading from accelerometer + magnetometer (still right when tilted)", async () => {
  M.isAvailableAsync.mockResolvedValue(false);
  A.isAvailableAsync.mockResolvedValue(true);
  G.isAvailableAsync.mockResolvedValue(true);
  const { result } = await renderHook(() => useHeading(true));
  await waitFor(() => expect(G.addListener).toHaveBeenCalled());
  await act(async () => fireAcc({ x: 0, y: 0, z: 1 }));
  await act(async () => fireMag({ x: -20, y: 0, z: -40 }));
  expect(result.current.heading).toBeCloseTo(90, 0);
  expect(L.watchHeadingAsync).not.toHaveBeenCalled();
});

test("falls back to the compass heading when there's no rotation sensor", async () => {
  M.isAvailableAsync.mockResolvedValue(false);
  const { result } = await renderHook(() => useHeading(true));
  await waitFor(() => expect(L.watchHeadingAsync).toHaveBeenCalled());
  await act(async () => fireLoc({ trueHeading: 80, magHeading: 70, accuracy: 3 }));
  expect(result.current.heading).toBe(80);
});

test("heading stays null with no sensor at all", async () => {
  M.isAvailableAsync.mockResolvedValue(false);
  L.watchHeadingAsync.mockRejectedValue(new Error("no sensor"));
  const { result } = await renderHook(() => useHeading(true));
  await waitFor(() => expect(L.watchHeadingAsync).toHaveBeenCalled());
  expect(result.current.heading).toBeNull();
});

test("inactive does not subscribe", async () => {
  const { result } = await renderHook(() => useHeading(false));
  await act(async () => {});
  expect(M.addListener).not.toHaveBeenCalled();
  expect(result.current.heading).toBeNull();
});

test("unmount removes the subscription", async () => {
  const { unmount } = await renderHook(() => useHeading(true));
  await waitFor(() => expect(M.addListener).toHaveBeenCalled());
  await unmount();
  expect(removeMotion).toHaveBeenCalledTimes(1);
});

describe("smoothing", () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  const start = async () => {
    const hook = await renderHook(() => useHeading(true));
    await act(async () => {});
    return hook;
  };
  const advance = (ms: number) =>
    act(async () => {
      jest.advanceTimersByTime(ms);
    });

  test("eases to the latest reading and settles on it", async () => {
    const { result } = await start();
    await act(async () => fireMotion(flat(0)));
    await act(async () => fireMotion(flat(90)));
    await advance(1000);
    expect(Math.abs(angleOf(result.current.angle) - 90)).toBeLessThan(0.5);
    expect(Math.abs((result.current.heading ?? 0) - 90)).toBeLessThan(1);
  });

  test("responds within a few frames (not 15 updates a second)", async () => {
    const { result } = await start();
    await act(async () => fireMotion(flat(0)));
    await act(async () => fireMotion(flat(60)));
    await advance(100);
    expect(angleOf(result.current.angle)).toBeGreaterThan(45);
  });

  test("crossing north turns the short way (angle keeps going, no spin back)", async () => {
    const { result } = await start();
    await act(async () => fireMotion(flat(350)));
    await act(async () => fireMotion(flat(10)));
    await advance(1000);
    expect(Math.abs(angleOf(result.current.angle) - 370)).toBeLessThan(0.5);
    expect(Math.abs((result.current.heading ?? 0) - 10)).toBeLessThan(1);
  });

  test("React updates (the label) are throttled to 10 a second", async () => {
    let renders = 0;
    await renderHook(() => {
      renders++;
      return useHeading(true);
    });
    await act(async () => {});
    await act(async () => fireMotion(flat(0)));
    const before = renders;
    for (let i = 1; i <= 30; i++) {
      await act(async () => fireMotion(flat(i * 3)));
      await advance(16); // 30 sensor events over ~0.5 s
    }
    expect(renders - before).toBeLessThanOrEqual(7);
  });

  test("two users share one sensor subscription", async () => {
    await renderHook(() => {
      useHeading(true);
      useHeading(true);
    });
    await act(async () => {});
    expect(M.addListener).toHaveBeenCalledTimes(1);
  });
});
