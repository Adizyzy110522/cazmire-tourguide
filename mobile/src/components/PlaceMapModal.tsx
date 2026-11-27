import { useEffect, useMemo, useRef, useState } from "react";
import { Linking, Modal, Pressable, Text, View } from "react-native";
import { Feather, MaterialCommunityIcons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useNetworkState } from "expo-network";
import {
  Camera,
  GeoJSONSource,
  Layer,
  Map,
  Marker,
  type CameraRef,
  type LngLatBounds,
} from "@maplibre/maplibre-react-native";
import {
  fonts,
  palette,
  radius,
  type,
  useTheme,
  useThemeMode,
} from "../theme/brand";
import {
  describeLeg,
  distanceMeters,
  HERE_RADIUS_M,
  type LngLat,
} from "../map/geo";
import { getRoute } from "../map/route";
import {
  buildMapStyle,
  ESRI_ATTRIBUTION,
  OSM_ATTRIBUTION,
  type MapMode,
} from "../map/style";
import { getOfflineTilesUrl } from "../map/tiles";
import { useUserLocation } from "../map/useUserLocation";

const NOTICE_MS = 3000;
const SATELLITE_OFFLINE = "Satellite needs internet";

const boundsOf = (a: LngLat, b: LngLat): LngLatBounds => [
  Math.min(a[0], b[0]),
  Math.min(a[1], b[1]),
  Math.max(a[0], b[0]),
  Math.max(a[1], b[1]),
];

// Circle radius (px) that matches `meters` on the ground at every zoom.
const metersToPixels = (meters: number, lat: number) => {
  const atZoom0 = meters / (156543.03 * Math.cos((lat * Math.PI) / 180));
  return [
    "interpolate",
    ["exponential", 2],
    ["zoom"],
    0,
    atZoom0,
    22,
    atZoom0 * 2 ** 22,
  ] as ["interpolate", ["exponential", number], ["zoom"], number, number, number, number];
};

export function PlaceMapModal({
  visible,
  onClose,
  place,
}: {
  visible: boolean;
  onClose: () => void;
  place: { name: string; location: { lat: number; lng: number } };
}) {
  const t = useTheme();
  const { isDark } = useThemeMode();
  const insets = useSafeAreaInsets();
  const net = useNetworkState();
  const loc = useUserLocation(visible);
  const cam = useRef<CameraRef>(null);
  const fitted = useRef(false);

  const [mode, setMode] = useState<MapMode>("map");
  const [tilesUrl, setTilesUrl] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  // The native camera drops commands sent before the style has loaded.
  const [mapReady, setMapReady] = useState(false);

  const target: LngLat = [place.location.lng, place.location.lat];
  const offline = net.isInternetReachable === false || net.isConnected === false;
  const shownMode: MapMode = mode === "satellite" && offline ? "map" : mode;

  // Load the bundled map file; reset per-open state when closed.
  useEffect(() => {
    if (!visible) {
      fitted.current = false;
      setMapReady(false);
      setMode("map");
      setNotice(null);
      return;
    }
    let live = true;
    getOfflineTilesUrl()
      .then((u) => live && setTilesUrl(u))
      .catch(() => live && setNotice("The offline map couldn't load"));
    return () => {
      live = false;
    };
  }, [visible]);

  // Short-lived notices (e.g. satellite with no signal).
  useEffect(() => {
    if (!notice) return;
    const id = setTimeout(() => setNotice(null), NOTICE_MS);
    return () => clearTimeout(id);
  }, [notice]);

  // Lost signal while on satellite: fall back to the map and say why.
  useEffect(() => {
    if (mode === "satellite" && offline) setNotice(SATELLITE_OFFLINE);
  }, [mode, offline]);

  const chooseMode = (m: MapMode) => {
    if (m === "satellite" && offline) {
      setNotice(SATELLITE_OFFLINE);
      return;
    }
    setMode(m);
  };

  const fit = () => {
    // Far apart: frame both pins. At the place (or no fix): street level,
    // since fitting a near-zero-size box would zoom in to the maximum.
    if (loc.position && distanceMeters(loc.position, target) >= HERE_RADIUS_M) {
      cam.current?.fitBounds(boundsOf(loc.position, target), {
        padding: { top: insets.top + 90, bottom: 230, left: 60, right: 60 },
        duration: 700,
      });
    } else {
      cam.current?.flyTo({
        center: target,
        zoom: loc.position ? 17 : 15,
        duration: 700,
      });
    }
  };

  // First GPS fix (once the map can move): frame both pins, once per open.
  useEffect(() => {
    if (loc.status === "ready" && mapReady && !fitted.current) {
      fitted.current = true;
      fit();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loc.status, mapReady]);

  const style = useMemo(
    () =>
      tilesUrl
        ? buildMapStyle({ theme: t, isDark, mode: shownMode, tilesUrl })
        : null,
    [t, isDark, shownMode, tilesUrl],
  );

  const route = loc.position ? getRoute(loc.position, target) : null;
  const leg = loc.position ? describeLeg(loc.position, target) : null;

  return (
    <Modal
      visible={visible}
      animationType="slide"
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <View style={{ flex: 1, backgroundColor: t.background }}>
        {style && (
          <Map
            style={{ flex: 1 }}
            mapStyle={style}
            attribution={false}
            logo={false}
            compass={false}
            onDidFinishLoadingStyle={() => setMapReady(true)}
          >
            <Camera
              ref={cam}
              initialViewState={{ center: target, zoom: 15 }}
            />

            {route && (
              <GeoJSONSource
                id="route"
                data={{
                  type: "Feature",
                  properties: {},
                  geometry: { type: "LineString", coordinates: route.coordinates },
                }}
              >
                <Layer
                  id="route-line"
                  type="line"
                  layout={{ "line-cap": "round" }}
                  paint={{
                    "line-color": palette.carmine,
                    "line-width": 3,
                    "line-dasharray": [2, 2],
                  }}
                />
              </GeoJSONSource>
            )}

            {loc.position && loc.accuracyM != null && (
              <GeoJSONSource
                id="accuracy"
                data={{
                  type: "Feature",
                  properties: {},
                  geometry: { type: "Point", coordinates: loc.position },
                }}
              >
                <Layer
                  id="accuracy-ring"
                  type="circle"
                  paint={{
                    "circle-radius": metersToPixels(loc.accuracyM, loc.position[1]),
                    "circle-color": t.text,
                    "circle-opacity": 0.08,
                    "circle-stroke-color": t.text,
                    "circle-stroke-opacity": 0.2,
                    "circle-stroke-width": 1,
                  }}
                />
              </GeoJSONSource>
            )}

            {loc.position && (
              <Marker id="you" lngLat={loc.position}>
                <View
                  style={{
                    width: 18,
                    height: 18,
                    borderRadius: radius.dot,
                    backgroundColor: t.text,
                    borderWidth: 3,
                    borderColor: t.surface,
                  }}
                />
              </Marker>
            )}

            <Marker id="place" lngLat={target} anchor="bottom">
              <View style={{ alignItems: "center" }}>
                <View
                  style={{
                    backgroundColor: t.surface,
                    borderColor: t.border,
                    borderWidth: 1,
                    borderRadius: radius.sm,
                    paddingHorizontal: 8,
                    paddingVertical: 4,
                    maxWidth: 180,
                  }}
                >
                  <Text
                    numberOfLines={1}
                    style={{ fontFamily: fonts.semibold, fontSize: 12, color: t.text }}
                  >
                    {place.name}
                  </Text>
                </View>
                <MaterialCommunityIcons
                  name="map-marker"
                  size={40}
                  color={palette.carmine}
                />
              </View>
            </Marker>
          </Map>
        )}

        {/* Top bar: close + Map/Satellite */}
        <View
          style={{
            position: "absolute",
            top: insets.top + 12,
            left: 16,
            right: 16,
            flexDirection: "row",
            justifyContent: "space-between",
            alignItems: "center",
          }}
        >
          <Pressable
            onPress={onClose}
            hitSlop={12}
            accessibilityLabel="Close map"
            style={{
              width: 44,
              height: 44,
              borderRadius: radius.dot,
              backgroundColor: t.surface,
              borderWidth: 1,
              borderColor: t.border,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Feather name="x" size={22} color={t.text} />
          </Pressable>

          <View
            style={{
              flexDirection: "row",
              backgroundColor: t.surface,
              borderWidth: 1,
              borderColor: t.border,
              borderRadius: radius.dot,
              padding: 3,
            }}
          >
            {(["map", "satellite"] as const).map((m) => {
              const on = shownMode === m;
              return (
                <Pressable
                  key={m}
                  onPress={() => chooseMode(m)}
                  accessibilityState={{ selected: on }}
                  style={{
                    paddingHorizontal: 14,
                    paddingVertical: 8,
                    borderRadius: radius.dot,
                    backgroundColor: on ? t.accent : "transparent",
                  }}
                >
                  <Text
                    style={{
                      fontFamily: fonts.semibold,
                      fontSize: 13,
                      color: on ? t.onAccent : t.textSecondary,
                    }}
                  >
                    {m === "map" ? "Map" : "Satellite"}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        {/* Bottom: notice, attribution, card */}
        <View
          pointerEvents="box-none"
          style={{ position: "absolute", left: 0, right: 0, bottom: 0 }}
        >
          {notice && (
            <View
              style={{
                alignSelf: "center",
                backgroundColor: t.text,
                borderRadius: radius.dot,
                paddingHorizontal: 14,
                paddingVertical: 8,
                marginBottom: 10,
              }}
            >
              <Text style={{ fontFamily: fonts.medium, fontSize: 13, color: t.background }}>
                {notice}
              </Text>
            </View>
          )}

          <Text
            style={{
              alignSelf: "flex-end",
              marginRight: 10,
              marginBottom: 6,
              fontFamily: fonts.body,
              fontSize: 9,
              textAlign: "right",
              color: shownMode === "satellite" ? "#FFFFFF" : t.textTertiary,
              textShadowColor: shownMode === "satellite" ? "rgba(0,0,0,0.6)" : "transparent",
              textShadowRadius: 2,
            }}
          >
            {[OSM_ATTRIBUTION, ...(shownMode === "satellite" ? ESRI_ATTRIBUTION : [])].join("\n")}
          </Text>

          <View
            style={{
              backgroundColor: t.surface,
              borderTopWidth: 1,
              borderColor: t.border,
              paddingHorizontal: 24,
              paddingTop: 20,
              paddingBottom: insets.bottom + 20,
            }}
          >
            <Text style={[type.label, { color: t.textTertiary }]}>Directions</Text>
            <Text
              numberOfLines={2}
              style={{
                fontFamily: fonts.bold,
                fontSize: 22,
                letterSpacing: -0.6,
                color: t.text,
                marginTop: 6,
              }}
            >
              {place.name}
            </Text>

            <Text style={[type.body, { color: t.textSecondary, marginTop: 8 }]}>
              {loc.status === "denied"
                ? "Turn on location to see how far you are"
                : leg
                  ? [leg.distanceText, leg.directionText].filter(Boolean).join(" · ")
                  : "Finding your location…"}
            </Text>

            <View style={{ flexDirection: "row", gap: 10, marginTop: 16 }}>
              {loc.status === "denied" &&
                (loc.canAskAgain ? (
                  <CardButton label="Try again" icon="refresh-cw" onPress={loc.retry} />
                ) : (
                  <CardButton
                    label="Open settings"
                    icon="settings"
                    onPress={() => Linking.openSettings().catch(() => {})}
                  />
                ))}
              <CardButton label="Recenter" icon="crosshair" onPress={fit} />
            </View>
          </View>
        </View>
      </View>
    </Modal>
  );
}

function CardButton({
  label,
  icon,
  onPress,
}: {
  label: string;
  icon: "refresh-cw" | "crosshair" | "settings";
  onPress: () => void;
}) {
  const t = useTheme();
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => ({
        flexDirection: "row",
        alignItems: "center",
        gap: 8,
        paddingHorizontal: 16,
        paddingVertical: 10,
        borderWidth: 1,
        borderColor: pressed ? t.accent : t.border,
        borderRadius: radius.md,
      })}
    >
      <Feather name={icon} size={16} color={t.accentOnSurface} />
      <Text style={[type.button, { color: t.text }]}>{label}</Text>
    </Pressable>
  );
}
