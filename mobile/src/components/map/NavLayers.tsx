import { memo, useMemo } from "react";
import { GeoJSONSource, Images, Layer } from "@maplibre/maplibre-react-native";
import { palette, useTheme } from "../../theme/brand";
import { gpsColor, type GpsQuality } from "../../map/gps";
import type { LngLat } from "../../map/geo";
import { useHeading } from "../../map/useHeading";

// The route line and the user's marker, drawn by the map engine from ONE
// always-mounted source, so the route is always under the marker (layers
// within a source keep their order, even after a style switch).

const ARROW = require("../../../assets/map/heading-arrow.png");
const IS_LINE = ["==", ["geometry-type"], "LineString"] as ["==", ["geometry-type"], string];
const IS_USER = ["==", ["get", "kind"], "user"] as ["==", ["get", string], string];
const IS_LAST_KNOWN = ["==", ["get", "kind"], "lastKnown"] as ["==", ["get", string], string];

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

const fade = { duration: 600, delay: 0 };

export const NavLayers = memo(function NavLayers({
  route,
  position,
  lastKnown,
  accuracyM,
  quality,
  isDark,
  routeShown,
}: {
  route: LngLat[] | null;
  position: LngLat | null;
  /** Shown dimmed until the first live fix. */
  lastKnown?: LngLat | null;
  accuracyM: number | null;
  quality: GpsQuality;
  isDark: boolean;
  routeShown: boolean;
}) {
  const t = useTheme();
  const { heading } = useHeading(true);
  const glow = gpsColor(quality, isDark);

  // Serialized here (memoized) so heading-only re-renders don't re-send the data.
  const data = useMemo(
    () =>
      JSON.stringify({
        type: "FeatureCollection",
        features: [
          ...(route ? [{ type: "Feature", properties: {}, geometry: { type: "LineString", coordinates: route } }] : []),
          ...(position
            ? [{ type: "Feature", properties: { kind: "user" }, geometry: { type: "Point", coordinates: position } }]
            : lastKnown
              ? [{ type: "Feature", properties: { kind: "lastKnown" }, geometry: { type: "Point", coordinates: lastKnown } }]
              : []),
        ],
      }),
    [route, position, lastKnown],
  );

  return (
    <>
      <Images images={{ "heading-arrow": ARROW }} />
      <GeoJSONSource id="nav" data={data}>
        <Layer
          id="route-glow"
          type="line"
          filter={IS_LINE}
          layout={{ "line-cap": "round", "line-join": "round" }}
          paint={{
            "line-color": palette.carmine,
            "line-width": 10,
            "line-blur": 6,
            "line-opacity": routeShown ? 0.45 : 0,
            "line-opacity-transition": fade,
          }}
        />
        <Layer
          id="route-core"
          type="line"
          filter={IS_LINE}
          layout={{ "line-cap": "round", "line-join": "round" }}
          paint={{
            "line-color": palette.carmine,
            "line-width": 4,
            "line-opacity": routeShown ? 1 : 0,
            "line-opacity-transition": fade,
          }}
        />
        <Layer
          id="user-last-known"
          type="circle"
          filter={IS_LAST_KNOWN}
          paint={{
            "circle-radius": 7,
            "circle-color": t.text,
            "circle-opacity": 0.35,
            "circle-stroke-color": t.surface,
            "circle-stroke-width": 2,
            "circle-stroke-opacity": 0.6,
          }}
        />
        <Layer
          id="user-accuracy"
          type="circle"
          filter={IS_USER}
          paint={{
            "circle-radius": metersToPixels(accuracyM ?? 0, position?.[1] ?? 10.35),
            "circle-color": glow,
            "circle-opacity": 0.08,
            "circle-stroke-color": glow,
            "circle-stroke-opacity": accuracyM == null ? 0 : 0.25,
            "circle-stroke-width": 1,
          }}
        />
        <Layer
          id="user-glow"
          type="circle"
          filter={IS_USER}
          paint={{ "circle-radius": 16, "circle-blur": 0.8, "circle-color": glow, "circle-opacity": 0.55 }}
        />
        {/* always mounted (stable layer order); hidden until a heading arrives */}
        <Layer
          id="user-heading"
          type="symbol"
          filter={IS_USER}
          layout={{
            "icon-image": "heading-arrow",
            "icon-size": 0.35,
            "icon-rotate": heading ?? 0,
            "icon-rotation-alignment": "map",
            "icon-allow-overlap": true,
            "icon-ignore-placement": true,
            "icon-offset": [0, -40],
          }}
          paint={{ "icon-opacity": heading === null ? 0 : 1 }}
        />
        <Layer
          id="user-dot"
          type="circle"
          filter={IS_USER}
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
});
