// Heading updates (~10/s) must not re-render the whole map screen: only the
// compass and the map arrow subscribe to the shared heading reading.
import { act, render } from "@testing-library/react-native";
import * as Location from "expo-location";
import { PlaceMapModal } from "../PlaceMapModal";

const mockChipRenders = jest.fn();
jest.mock("../map/GpsChip", () => ({
  GpsChip: () => {
    mockChipRenders();
    return null;
  },
}));
jest.mock("@maplibre/maplibre-react-native", () => {
  const React = require("react");
  const Pass = ({ children }: { children?: unknown }) => children ?? null;
  return {
    Map: (p: { children?: unknown }) => p.children,
    Camera: React.forwardRef(() => null),
    GeoJSONSource: Pass,
    Layer: () => null,
    Images: () => null,
    Marker: Pass,
  };
});
jest.mock("react-native-safe-area-context", () =>
  require("react-native-safe-area-context/jest/mock").default,
);
jest.mock("../../map/tiles", () => ({ getOfflineTilesUrl: () => Promise.resolve("pmtiles://t") }));
jest.mock("../../map/preload", () => ({ configureMapCache: jest.fn() }));
jest.mock("../../map/glyphs", () => ({ getGlyphsUrl: () => Promise.resolve("file:///g/{fontstack}/{range}.pbf"), LABEL_FONT: "NotoSansMedium" }));
jest.mock("../../map/useRoute", () => ({ useRoute: () => null }));
jest.mock("expo-network", () => ({
  useNetworkState: () => ({ isConnected: true, isInternetReachable: true }),
}));
jest.mock("../../map/useUserLocation", () => ({
  useUserLocation: () => ({
    status: "locating",
    position: null,
    accuracyM: null,
    lastFixAt: null,
    canAskAgain: true,
    retry: () => {},
  }),
}));
jest.mock("expo-location", () => ({ watchHeadingAsync: jest.fn() }));

test("heading updates don't re-render the modal", async () => {
  let fire: (h: unknown) => void = () => {};
  (Location.watchHeadingAsync as jest.Mock).mockImplementation(async (cb: (h: unknown) => void) => {
    fire = cb;
    return { remove: () => {} };
  });
  await render(
    <PlaceMapModal visible onClose={() => {}} place={{ name: "P", location: { lat: 10.35, lng: 124.79 } }} />,
  );
  await act(async () => {});
  const before = mockChipRenders.mock.calls.length;
  for (const deg of [10, 40, 80, 120, 160]) {
    await act(async () => fire({ trueHeading: deg, magHeading: deg, accuracy: 3 }));
  }
  expect(mockChipRenders.mock.calls.length).toBe(before);
});
