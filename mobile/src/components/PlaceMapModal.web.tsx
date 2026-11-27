// Web version of the place map. MapLibre's native map can't run in a browser
// (and importing it crashes the web build), so on web we open the place in
// OpenStreetMap in a new tab instead. Expo picks this file automatically on web.
import { useEffect } from "react";
import { Linking } from "react-native";

export const osmUrl = (lat: number, lng: number) =>
  `https://www.openstreetmap.org/?mlat=${lat}&mlon=${lng}#map=16/${lat}/${lng}`;

export function PlaceMapModal({
  visible,
  onClose,
  place,
}: {
  visible: boolean;
  onClose: () => void;
  place: { name: string; location: { lat: number; lng: number } };
}) {
  const { lat, lng } = place.location;

  useEffect(() => {
    if (!visible) return;
    Linking.openURL(osmUrl(lat, lng)).catch(() => {});
    onClose();
  }, [visible, lat, lng, onClose]);

  return null;
}
