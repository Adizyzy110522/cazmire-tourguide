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
