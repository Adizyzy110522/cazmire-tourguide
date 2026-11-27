import { act, renderHook, waitFor } from "@testing-library/react-native";
import * as Location from "expo-location";
import { useUserLocation } from "../useUserLocation";

jest.mock("expo-location", () => ({
  Accuracy: { High: 4 },
  requestForegroundPermissionsAsync: jest.fn(),
  hasServicesEnabledAsync: jest.fn(),
  watchPositionAsync: jest.fn(),
}));

const L = Location as jest.Mocked<typeof Location>;
let fire: (loc: unknown) => void;
const remove = jest.fn();

beforeEach(() => {
  jest.clearAllMocks();
  L.requestForegroundPermissionsAsync.mockResolvedValue({ status: "granted" } as never);
  L.hasServicesEnabledAsync.mockResolvedValue(true);
  L.watchPositionAsync.mockImplementation(async (_opts, cb) => {
    fire = cb as (loc: unknown) => void;
    return { remove };
  });
});

test("initial status: locating with no position until the first fix", async () => {
  const { result } = await renderHook(() => useUserLocation(true));
  await waitFor(() => expect(L.watchPositionAsync).toHaveBeenCalled());
  expect(result.current.status).toBe("locating");
  expect(result.current.position).toBeNull();
});

test("ready: first fix sets position and accuracy", async () => {
  const { result } = await renderHook(() => useUserLocation(true));
  await waitFor(() => expect(L.watchPositionAsync).toHaveBeenCalled());
  await act(async () => fire({ coords: { longitude: 124.8, latitude: 10.3, accuracy: 12 } }));
  expect(result.current.status).toBe("ready");
  expect(result.current.position).toEqual([124.8, 10.3]);
  expect(result.current.accuracyM).toBe(12);
});

test("denied: permission refused never starts watching", async () => {
  L.requestForegroundPermissionsAsync.mockResolvedValue({ status: "denied" } as never);
  const { result } = await renderHook(() => useUserLocation(true));
  await waitFor(() => expect(result.current.status).toBe("denied"));
  expect(L.watchPositionAsync).not.toHaveBeenCalled();
});

test("denied: location services off", async () => {
  L.hasServicesEnabledAsync.mockResolvedValue(false);
  const { result } = await renderHook(() => useUserLocation(true));
  await waitFor(() => expect(result.current.status).toBe("denied"));
  expect(L.watchPositionAsync).not.toHaveBeenCalled();
});

test("retry re-runs the permission flow after denial", async () => {
  L.requestForegroundPermissionsAsync.mockResolvedValueOnce({ status: "denied" } as never);
  const { result } = await renderHook(() => useUserLocation(true));
  await waitFor(() => expect(result.current.status).toBe("denied"));
  await act(async () => result.current.retry());
  await waitFor(() => expect(result.current.status).toBe("locating"));
  expect(L.watchPositionAsync).toHaveBeenCalledTimes(1);
});

test("inactive does nothing", async () => {
  const { result } = await renderHook(() => useUserLocation(false));
  expect(result.current.status).toBe("idle");
  expect(L.requestForegroundPermissionsAsync).not.toHaveBeenCalled();
});

test("unmount removes subscription", async () => {
  const { unmount } = await renderHook(() => useUserLocation(true));
  await waitFor(() => expect(L.watchPositionAsync).toHaveBeenCalled());
  await act(async () => fire({ coords: { longitude: 124.8, latitude: 10.3, accuracy: 12 } }));
  await unmount();
  expect(remove).toHaveBeenCalledTimes(1);
});

test("going inactive removes subscription and resets to idle", async () => {
  const { result, rerender } = await renderHook(({ on }: { on: boolean }) => useUserLocation(on), {
    initialProps: { on: true },
  });
  await waitFor(() => expect(L.watchPositionAsync).toHaveBeenCalled());
  await rerender({ on: false });
  expect(remove).toHaveBeenCalledTimes(1);
  expect(result.current.status).toBe("idle");
  expect(result.current.position).toBeNull();
});

test("unmount before watch resolves still removes the late subscription", async () => {
  let resolveWatch!: (s: { remove: () => void }) => void;
  L.watchPositionAsync.mockImplementation(
    () => new Promise((r) => (resolveWatch = r)),
  );
  const { unmount } = await renderHook(() => useUserLocation(true));
  await waitFor(() => expect(L.watchPositionAsync).toHaveBeenCalled());
  await unmount();
  await act(async () => resolveWatch({ remove }));
  expect(remove).toHaveBeenCalledTimes(1);
});

test("permanent denial reports canAskAgain false", async () => {
  L.requestForegroundPermissionsAsync.mockResolvedValue({ status: "denied", canAskAgain: false } as never);
  const { result } = await renderHook(() => useUserLocation(true));
  await waitFor(() => expect(result.current.status).toBe("denied"));
  expect(result.current.canAskAgain).toBe(false);
});

test("canAskAgain defaults to true", async () => {
  const { result } = await renderHook(() => useUserLocation(true));
  await waitFor(() => expect(L.watchPositionAsync).toHaveBeenCalled());
  expect(result.current.canAskAgain).toBe(true);
});

test("ready sets lastFixAt from the fix timestamp", async () => {
  const { result } = await renderHook(() => useUserLocation(true));
  await waitFor(() => expect(L.watchPositionAsync).toHaveBeenCalled());
  await act(async () => fire({ timestamp: 123456, coords: { longitude: 124.8, latitude: 10.3, accuracy: 12 } }));
  expect(result.current.lastFixAt).toBe(123456);
});

test("lastFixAt is null before a fix", async () => {
  const { result } = await renderHook(() => useUserLocation(true));
  await waitFor(() => expect(L.watchPositionAsync).toHaveBeenCalled());
  expect(result.current.lastFixAt).toBeNull();
});
