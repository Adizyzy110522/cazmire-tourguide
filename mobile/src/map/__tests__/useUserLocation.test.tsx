import { act, renderHook, waitFor } from "@testing-library/react-native";
import * as Location from "expo-location";
import { useUserLocation, warmUpLocation } from "../useUserLocation";

jest.mock("expo-location", () => ({
  Accuracy: { High: 4, BestForNavigation: 6 },
  requestForegroundPermissionsAsync: jest.fn(),
  getForegroundPermissionsAsync: jest.fn(),
  hasServicesEnabledAsync: jest.fn(),
  watchPositionAsync: jest.fn(),
  getLastKnownPositionAsync: jest.fn(),
  getProviderStatusAsync: jest.fn(),
  enableNetworkProviderAsync: jest.fn(),
}));

// The watcher is shared module state; every test releases what it holds
// (hooks unmount after each test), which stops and clears it.
const L = Location as jest.Mocked<typeof Location>;
let fire: (loc: unknown) => void;
const remove = jest.fn();

beforeEach(() => {
  jest.clearAllMocks();
  L.getForegroundPermissionsAsync.mockResolvedValue({ status: "granted" } as never);
  L.getLastKnownPositionAsync.mockResolvedValue(null);
  L.getProviderStatusAsync.mockResolvedValue({ networkAvailable: true } as never);
  L.enableNetworkProviderAsync.mockResolvedValue(undefined);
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

const flushAsync = () => act(async () => { await new Promise((r) => setTimeout(r, 0)); });

test("asks for the phone's best GPS accuracy, a fix every second", async () => {
  await renderHook(() => useUserLocation(true));
  await waitFor(() => expect(L.watchPositionAsync).toHaveBeenCalled());
  expect(L.watchPositionAsync.mock.calls[0][0]).toEqual({ accuracy: 6, timeInterval: 1000, distanceInterval: 0 });
});

test("warm-up without permission never asks for it (no dialog on the place page)", async () => {
  L.getForegroundPermissionsAsync.mockResolvedValue({ status: "undetermined" } as never);
  const release = warmUpLocation();
  await flushAsync();
  expect(L.requestForegroundPermissionsAsync).not.toHaveBeenCalled();
  expect(L.watchPositionAsync).not.toHaveBeenCalled();
  release();
});

test("warm-up starts GPS early and the map reuses the same watcher (and its fix)", async () => {
  const release = warmUpLocation();
  await waitFor(() => expect(L.watchPositionAsync).toHaveBeenCalledTimes(1));
  await act(async () => fire({ timestamp: 5, coords: { longitude: 124.8, latitude: 10.3, accuracy: 8 } }));
  const { result, unmount } = await renderHook(() => useUserLocation(true));
  await flushAsync();
  expect(L.watchPositionAsync).toHaveBeenCalledTimes(1);
  expect(result.current.status).toBe("ready"); // fix already there when the map opens
  expect(result.current.position).toEqual([124.8, 10.3]);
  await unmount();
  expect(remove).not.toHaveBeenCalled(); // place page still holds it
  release();
  expect(remove).toHaveBeenCalledTimes(1);
});

test("releasing a warm-up before it started never leaves GPS running", async () => {
  let grant!: (v: unknown) => void;
  L.getForegroundPermissionsAsync.mockReturnValue(new Promise((r) => (grant = r)) as never);
  const release = warmUpLocation();
  release();
  await act(async () => grant({ status: "granted" }));
  await flushAsync();
  expect(L.watchPositionAsync).not.toHaveBeenCalled();
});

test("last known position shows at once, without counting as a fix", async () => {
  L.getLastKnownPositionAsync.mockResolvedValue({ timestamp: 1, coords: { longitude: 124.7, latitude: 10.2, accuracy: 30 } } as never);
  const { result } = await renderHook(() => useUserLocation(true));
  await waitFor(() => expect(result.current.lastKnown).toEqual([124.7, 10.2]));
  expect(result.current.status).toBe("locating");
  expect(result.current.position).toBeNull();
  expect(result.current.lastFixAt).toBeNull();
});

test("asks Android to turn on precise location once per map open when it's off; refusal is ignored", async () => {
  L.getProviderStatusAsync.mockResolvedValue({ networkAvailable: false } as never);
  L.enableNetworkProviderAsync.mockRejectedValue(new Error("user said no"));
  const { result } = await renderHook(() => useUserLocation(true));
  await waitFor(() => expect(L.enableNetworkProviderAsync).toHaveBeenCalledTimes(1));
  await flushAsync();
  expect(result.current.status).toBe("locating"); // still watching GPS
});

test("doesn't prompt for precise location when it's already on", async () => {
  await renderHook(() => useUserLocation(true));
  await waitFor(() => expect(L.watchPositionAsync).toHaveBeenCalled());
  await flushAsync();
  expect(L.enableNetworkProviderAsync).not.toHaveBeenCalled();
});
