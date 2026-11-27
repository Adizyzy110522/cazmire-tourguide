import { act, renderHook, waitFor } from "@testing-library/react-native";
import * as Location from "expo-location";
import { useHeading } from "../useHeading";

jest.mock("expo-location", () => ({ watchHeadingAsync: jest.fn() }));

const L = Location as jest.Mocked<typeof Location>;
let fire: (h: unknown) => void;
const remove = jest.fn();

beforeEach(() => {
  jest.clearAllMocks();
  L.watchHeadingAsync.mockImplementation(async (cb) => {
    fire = cb as (h: unknown) => void;
    return { remove };
  });
});

test("uses trueHeading when available", async () => {
  const { result } = await renderHook(() => useHeading(true));
  await waitFor(() => expect(L.watchHeadingAsync).toHaveBeenCalled());
  await act(async () => fire({ trueHeading: 80, magHeading: 70, accuracy: 3 }));
  expect(result.current.heading).toBe(80);
  expect(result.current.accuracy).toBe(3);
});

test("falls back to magHeading when trueHeading is -1", async () => {
  const { result } = await renderHook(() => useHeading(true));
  await waitFor(() => expect(L.watchHeadingAsync).toHaveBeenCalled());
  await act(async () => fire({ trueHeading: -1, magHeading: 70, accuracy: 2 }));
  expect(result.current.heading).toBe(70);
});

test("heading stays null when the watch rejects", async () => {
  L.watchHeadingAsync.mockRejectedValue(new Error("no sensor"));
  const { result } = await renderHook(() => useHeading(true));
  await waitFor(() => expect(L.watchHeadingAsync).toHaveBeenCalled());
  expect(result.current.heading).toBeNull();
});

test("inactive does not subscribe", async () => {
  const { result } = await renderHook(() => useHeading(false));
  expect(L.watchHeadingAsync).not.toHaveBeenCalled();
  expect(result.current.heading).toBeNull();
});

test("unmount removes the subscription", async () => {
  const { unmount } = await renderHook(() => useHeading(true));
  await waitFor(() => expect(L.watchHeadingAsync).toHaveBeenCalled());
  await act(async () => {});
  await unmount();
  expect(remove).toHaveBeenCalledTimes(1);
});

describe("settling and sharing", () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  test("keeps easing to the final heading after events stop", async () => {
    const { result } = await renderHook(() => useHeading(true));
    await act(async () => {});
    await act(async () => fire({ trueHeading: 0, magHeading: 0, accuracy: 3 }));
    await act(async () => fire({ trueHeading: 30, magHeading: 30, accuracy: 3 }));
    await act(async () => fire({ trueHeading: 60, magHeading: 60, accuracy: 3 }));
    await act(async () => fire({ trueHeading: 90, magHeading: 90, accuracy: 3 }));
    await act(async () => {
      jest.advanceTimersByTime(3000);
    });
    expect(Math.abs((result.current.heading ?? 0) - 90)).toBeLessThan(1);
  });

  test("two users share one sensor subscription", async () => {
    await renderHook(() => {
      useHeading(true);
      useHeading(true);
    });
    await act(async () => {});
    expect(L.watchHeadingAsync).toHaveBeenCalledTimes(1);
  });
});
