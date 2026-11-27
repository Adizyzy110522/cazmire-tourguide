import { render } from "@testing-library/react-native";
import { Linking } from "react-native";
import { PlaceMapModal, osmUrl } from "../PlaceMapModal.web";

const place = { name: "Test Falls", location: { lat: 10.35, lng: 124.79 } };

beforeEach(() => {
  jest.clearAllMocks(); // jest-expo pre-mocks Linking, so calls would carry over
  jest.spyOn(Linking, "openURL").mockResolvedValue(undefined);
});
afterEach(() => jest.restoreAllMocks());

test("osmUrl pins the place in OpenStreetMap", () => {
  expect(osmUrl(10.35, 124.79)).toBe(
    "https://www.openstreetmap.org/?mlat=10.35&mlon=124.79#map=16/10.35/124.79",
  );
});

test("opening on web opens OpenStreetMap and closes itself", async () => {
  const onClose = jest.fn();
  await render(<PlaceMapModal visible onClose={onClose} place={place} />);
  expect(Linking.openURL).toHaveBeenCalledWith(osmUrl(10.35, 124.79));
  expect(onClose).toHaveBeenCalledTimes(1);
});

test("not visible does nothing", async () => {
  const onClose = jest.fn();
  await render(<PlaceMapModal visible={false} onClose={onClose} place={place} />);
  expect(Linking.openURL).not.toHaveBeenCalled();
  expect(onClose).not.toHaveBeenCalled();
});
