import { GeoJSONSource, Images, Layer } from "@maplibre/maplibre-react-native";
import { useTheme } from "../../theme/brand";
import { gpsColor, type GpsQuality } from "../../map/gps";
import type { LngLat } from "../../map/geo";

// The user's position drawn by the map engine (not a React view), so GPS
// updates don't move native views while the user pans.

// Circle radius (px) that matches `meters` on the ground at every zoom.
const metersToPixels = (meters: number, lat: number) => {
  const atZoom0 = meters / (156543.03 * Math.cos((lat * Math.PI) / 180));
  return ["interpolate", ["exponential", 2], ["zoom"], 0, atZoom0, 22, atZoom0 * 2 ** 22] as [
    "interpolate",
    ["exponential", number],
    ["zoom"],
    number,
    number,
    number,
    number,
  ];
};

const ARROW = require("../../../assets/map/heading-arrow.png");

export function UserLayers({
  position,
  accuracyM,
  heading,
  quality,
  isDark,
}: {
  position: LngLat;
  accuracyM: number | null;
  heading: number | null;
  quality: GpsQuality;
  isDark: boolean;
}) {
  const t = useTheme();
  const glow = gpsColor(quality, isDark);

  return (
    <>
      <Images images={{ "heading-arrow": ARROW }} />
      <GeoJSONSource
        id="user"
        data={{ type: "Feature", properties: {}, geometry: { type: "Point", coordinates: position } }}
      >
        {accuracyM != null && (
          <Layer
            id="user-accuracy"
            type="circle"
            paint={{
              "circle-radius": metersToPixels(accuracyM, position[1]),
              "circle-color": glow,
              "circle-opacity": 0.08,
              "circle-stroke-color": glow,
              "circle-stroke-opacity": 0.25,
              "circle-stroke-width": 1,
            }}
          />
        )}
        <Layer
          id="user-glow"
          type="circle"
          paint={{ "circle-radius": 16, "circle-blur": 0.8, "circle-color": glow, "circle-opacity": 0.55 }}
        />
        {heading !== null && (
          <Layer
            id="user-heading"
            type="symbol"
            layout={{
              "icon-image": "heading-arrow",
              "icon-size": 0.35,
              "icon-rotate": heading,
              "icon-rotation-alignment": "map",
              "icon-allow-overlap": true,
              "icon-ignore-placement": true,
              "icon-offset": [0, -40],
            }}
          />
        )}
        <Layer
          id="user-dot"
          type="circle"
          paint={{
            "circle-radius": 7,
            "circle-color": t.text,
            "circle-stroke-color": t.surface,
            "circle-stroke-width": 3,
          }}
        />
      </GeoJSONSource>
    </>
  );
}
