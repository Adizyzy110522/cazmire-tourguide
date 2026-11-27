import { act, renderHook } from "@testing-library/react-native";
import { AccessibilityInfo, Animated } from "react-native";
import { useIntro } from "../useIntro";

beforeEach(() => {
  jest.useFakeTimers();
  jest.spyOn(AccessibilityInfo, "isReduceMotionEnabled").mockResolvedValue(false);
});
afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

const advance = (ms: number) =>
  act(async () => {
    jest.advanceTimersByTime(ms);
  });

test("runs cover → scan → hud → done (map already ready)", async () => {
  const phases: string[] = [];
  const { result } = await renderHook(() => {
    const r = useIntro(true, true);
    phases.push(r.phase);
    return r;
  });
  expect(phases[0]).toBe("cover");
  await advance(0);
  expect(result.current.phase).toBe("scan");
  expect(result.current.neonOn).toBe(true);
  await advance(1600);
  expect(result.current.phase).toBe("hud");
  expect(result.current.neonOn).toBe(false);
  await advance(700);
  expect(result.current.phase).toBe("done");
});

test("the sweep waits for the map to be ready", async () => {
  const { result, rerender } = await renderHook(({ ready }: { ready: boolean }) => useIntro(true, ready), {
    initialProps: { ready: false },
  });
  await advance(1000);
  expect(result.current.phase).toBe("cover");
  await rerender({ ready: true });
  await advance(0);
  expect(result.current.phase).toBe("scan");
});

test("...but never more than 1.5 s", async () => {
  const { result } = await renderHook(() => useIntro(true, false));
  await advance(1400);
  expect(result.current.phase).toBe("cover");
  await advance(150);
  expect(result.current.phase).toBe("scan");
});

test("the sweep eases in and out (no linear start or stop)", async () => {
  const configs: { easing?: (t: number) => number; duration?: number }[] = [];
  const realTiming = Animated.timing;
  jest.spyOn(Animated, "timing").mockImplementation((v, cfg) => {
    configs.push(cfg);
    return realTiming(v, cfg);
  });
  await renderHook(() => useIntro(true, true));
  await advance(0);
  const scan = configs.find((c) => c.duration === 1600)!;
  expect(scan.easing!(0.1)).toBeLessThan(0.05);
  expect(scan.easing!(0.9)).toBeGreaterThan(0.95);
});

test("reduced motion skips the scan", async () => {
  jest.spyOn(AccessibilityInfo, "isReduceMotionEnabled").mockResolvedValue(true);
  const phases: string[] = [];
  const { result } = await renderHook(() => {
    const r = useIntro(true, true);
    phases.push(r.phase);
    return r;
  });
  await advance(3000);
  expect(phases).not.toContain("scan");
  expect(result.current.phase).toBe("done");
});

test("skip ends the intro immediately", async () => {
  const { result } = await renderHook(() => useIntro(true, true));
  await advance(500);
  expect(result.current.phase).toBe("scan");
  await act(async () => result.current.skip());
  expect(result.current.phase).toBe("done");
  expect(result.current.neonOn).toBe(false);
});

test("not visible stays idle", async () => {
  const { result } = await renderHook(() => useIntro(false));
  await advance(3000);
  expect(result.current.phase).toBe("cover");
});

test("unmount mid-intro stops the scan animation and clears pending timers", async () => {
  const stops: jest.Mock[] = [];
  const realTiming = Animated.timing;
  jest.spyOn(Animated, "timing").mockImplementation((v, cfg) => {
    const a = realTiming(v, cfg);
    const stop = jest.fn(a.stop.bind(a));
    stops.push(stop);
    return { ...a, start: a.start.bind(a), stop };
  });
  const { unmount } = await renderHook(() => useIntro(true, true));
  await advance(500); // mid-scan: scan running, "hud" and "done" timers pending
  expect(stops).toHaveLength(1);
  const clear = jest.spyOn(globalThis, "clearTimeout");
  await unmount();
  expect(stops[0]).toHaveBeenCalled();
  expect(clear.mock.calls.length).toBeGreaterThanOrEqual(2);
});

test("reopening replays the intro", async () => {
  const { result, rerender } = await renderHook(({ v }: { v: boolean }) => useIntro(v, true), {
    initialProps: { v: true },
  });
  await advance(3000);
  expect(result.current.phase).toBe("done");
  await rerender({ v: false });
  expect(result.current.phase).toBe("cover");
  await rerender({ v: true });
  await advance(0);
  expect(result.current.phase).toBe("scan");
});
