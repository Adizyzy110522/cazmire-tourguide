import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { Linking } from "react-native";
import { PlaceMapModal } from "../PlaceMapModal";

// --- MapLibre stand-ins: render children, expose camera calls and map props ---
const mockCamera = { fitBounds: jest.fn(), flyTo: jest.fn() };
let mockMapProps: Record<string, unknown> = {};
jest.mock("@maplibre/maplibre-react-native", () => {
  const React = require("react");
  const Pass = ({ children }: { children?: unknown }) => children ?? null;
  return {
    Map: (props: Record<string, unknown> & { children?: unknown }) => {
      mockMapProps = props;
      return props.children;
    },
    Camera: React.forwardRef((_p: unknown, ref: unknown) => {
      React.useImperativeHandle(ref, () => mockCamera);
      return null;
    }),
    GeoJSONSource: Pass,
    Layer: () => null,
    Marker: Pass,
  };
});
jest.mock("react-native-safe-area-context", () =>
  require("react-native-safe-area-context/jest/mock").default,
);
jest.mock("../../map/tiles", () => ({
  getOfflineTilesUrl: () => Promise.resolve("pmtiles://test"),
}));
jest.mock("expo-network", () => ({
  useNetworkState: () => ({ isConnected: true, isInternetReachable: true }),
}));

type Loc = {
  status: "idle" | "locating" | "ready" | "denied";
  position: [number, number] | null;
  accuracyM: number | null;
  canAskAgain: boolean;
  retry: () => void;
};
let mockLoc: Loc;
jest.mock("../../map/useUserLocation", () => ({ useUserLocation: () => mockLoc }));

const place = { name: "Test Falls", location: { lat: 10.35, lng: 124.79 } };
const flush = () => act(async () => {});
const finishStyle = () =>
  act(async () => (mockMapProps.onDidFinishLoadingStyle as () => void)());

beforeEach(() => {
  jest.clearAllMocks();
  mockMapProps = {};
  mockLoc = { status: "locating", position: null, accuracyM: null, canAskAgain: true, retry: jest.fn() };
});

test("first fix waits for the map style before framing both pins", async () => {
  mockLoc = { ...mockLoc, status: "ready", position: [124.75, 10.37], accuracyM: 10 };
  await render(<PlaceMapModal visible onClose={() => {}} place={place} />);
  await flush();
  expect(mockCamera.fitBounds).not.toHaveBeenCalled();
  await finishStyle();
  expect(mockCamera.fitBounds).toHaveBeenCalledTimes(1);
  expect(mockCamera.fitBounds.mock.calls[0][0]).toEqual([124.75, 10.35, 124.79, 10.37]);
});

test("at the place: zooms to street level instead of fitting a zero-size box", async () => {
  mockLoc = { ...mockLoc, status: "ready", position: [124.7900, 10.3501], accuracyM: 10 };
  await render(<PlaceMapModal visible onClose={() => {}} place={place} />);
  await flush();
  await finishStyle();
  expect(mockCamera.fitBounds).not.toHaveBeenCalled();
  expect(mockCamera.flyTo).toHaveBeenCalledWith(
    expect.objectContaining({ center: [124.79, 10.35], zoom: 17 }),
  );
  expect(screen.getByText("You're here")).toBeTruthy();
});

test("denied but can ask again: Try again retries", async () => {
  mockLoc = { ...mockLoc, status: "denied" };
  await render(<PlaceMapModal visible onClose={() => {}} place={place} />);
  await flush();
  expect(screen.getByText("Turn on location to see how far you are")).toBeTruthy();
  await fireEvent.press(screen.getByText("Try again"));
  expect(mockLoc.retry).toHaveBeenCalledTimes(1);
});

test("permanently denied: button opens system settings", async () => {
  mockLoc = { ...mockLoc, status: "denied", canAskAgain: false };
  const openSettings = jest.spyOn(Linking, "openSettings").mockResolvedValue(undefined);
  await render(<PlaceMapModal visible onClose={() => {}} place={place} />);
  await flush();
  expect(screen.queryByText("Try again")).toBeNull();
  await fireEvent.press(screen.getByText("Open settings"));
  expect(openSettings).toHaveBeenCalledTimes(1);
});

test("locating: card says it is finding the user", async () => {
  await render(<PlaceMapModal visible onClose={() => {}} place={place} />);
  await flush();
  expect(screen.getByText("Finding your location…")).toBeTruthy();
});
