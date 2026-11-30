import { useMemo, useRef, useState } from "react";
import { Animated, Pressable, StyleSheet, useWindowDimensions, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { Camera, Map } from "@maplibre/maplibre-react-native";
import { palette, useTheme } from "../../theme/brand";
import { buildNegativeStyle } from "../../map/style";
import type { LngLat } from "../../map/geo";

const BAND = 280;
const LEAD_BAND = 180;
// The leading wipe (uncovering the negative map) runs ahead and finishes at
// 60% of the sweep; the main band (uncovering the real map) follows it.
const LEAD_DONE_AT = 0.6;
const AnimatedGradient = Animated.createAnimatedComponent(LinearGradient);

export type NegativeMap = { tilesUrl: string; isDark: boolean; center: LngLat };

/**
 * The opening scan, two wipes top to bottom: a leading soft gradient draws in
 * a *negative* copy of the map (own non-interactive map instance, inverted
 * brand colours) over the blank screen, and the wide carmine band behind it
 * reveals the real map over the negative. Tap anywhere to skip.
 *
 * The negative map sits in a box whose top edge follows the line (inner view
 * moved back up so the map itself stays put). It renders into a TextureView,
 * which, unlike the default SurfaceView, can be clipped and moved. Until it
 * has drawn (or if there's no tile URL yet), a plain cover sweeps instead.
 */
export function IntroScan({
  progress,
  onSkip,
  negative,
  onNegativeDrawn,
}: {
  progress: Animated.Value;
  onSkip: () => void;
  negative: NegativeMap | null;
  /** The negative map has drawn: the sweep can start without it popping in. */
  onNegativeDrawn?: () => void;
}) {
  const t = useTheme();
  const { height } = useWindowDimensions();
  const [negDrawn, setNegDrawn] = useState(false);
  const [coverGone, setCoverGone] = useState(false);
  const coverOpacity = useRef(new Animated.Value(1)).current;

  const lineY = progress.interpolate({ inputRange: [0, 1], outputRange: [0, height + BAND / 2] });
  const leadY = progress.interpolate({
    inputRange: [0, LEAD_DONE_AT],
    outputRange: [0, height + LEAD_BAND / 2],
    extrapolate: "clamp",
  });
  const back = useMemo(() => Animated.multiply(lineY, -1), [lineY]);
  const style = useMemo(
    () => (negative ? buildNegativeStyle({ tilesUrl: negative.tilesUrl, isDark: negative.isDark }) : null),
    [negative?.tilesUrl, negative?.isDark], // eslint-disable-line react-hooks/exhaustive-deps
  );

  return (
    <Pressable testID="intro-scan" accessibilityLabel="Skip intro" onPress={onSkip} style={StyleSheet.absoluteFill}>
      {/* below the line: the negative map (or a cover) */}
      <Animated.View
        testID="intro-negative"
        pointerEvents="none"
        style={{ position: "absolute", left: 0, right: 0, top: 0, height, overflow: "hidden", transform: [{ translateY: lineY }] }}
      >
        <Animated.View style={{ height, transform: [{ translateY: back }] }}>
          {negative && style && (
            <Map
              testID="intro-negative-map"
              androidView="texture"
              style={{ flex: 1 }}
              mapStyle={style}
              attribution={false}
              logo={false}
              compass={false}
              touchZoom={false}
              touchPitch={false}
              touchRotate={false}
              dragPan={false}
              onDidFinishRenderingMapFully={() => {
                setNegDrawn(true);
                onNegativeDrawn?.();
                // if it arrives mid-sweep, fade it in rather than pop
                Animated.timing(coverOpacity, { toValue: 0, duration: 300, useNativeDriver: true }).start(
                  ({ finished }) => finished && setCoverGone(true),
                );
              }}
            >
              <Camera initialViewState={{ center: negative.center, zoom: 15 }} />
            </Map>
          )}
          {!(negative && negDrawn && coverGone) && (
            <Animated.View
              testID="intro-cover"
              style={[StyleSheet.absoluteFill, { backgroundColor: t.background, opacity: negDrawn ? coverOpacity : 1 }]}
            />
          )}
        </Animated.View>
      </Animated.View>

      {/* below the leading wipe: still blank */}
      <Animated.View
        testID="intro-lead-cover"
        pointerEvents="none"
        style={{
          position: "absolute",
          left: 0,
          right: 0,
          top: 0,
          height: height + LEAD_BAND,
          backgroundColor: t.background,
          transform: [{ translateY: leadY }],
        }}
      />
      {/* the leading wipe's soft gradient edge */}
      <AnimatedGradient
        testID="intro-lead-band"
        pointerEvents="none"
        colors={["transparent", palette.carmine + "26", palette.carmineLight + "80", palette.carmine + "26", "transparent"]}
        locations={[0, 0.3, 0.5, 0.7, 1]}
        style={{
          position: "absolute",
          left: 0,
          right: 0,
          top: -LEAD_BAND / 2,
          height: LEAD_BAND,
          transform: [{ translateY: leadY }],
        }}
      />

      {/* the scan band, centred on the line: soft edges, white-hot core */}
      <AnimatedGradient
        testID="intro-band"
        pointerEvents="none"
        colors={[
          "transparent",
          palette.carmine + "22",
          palette.carmine + "66",
          palette.carmineLight + "CC",
          "rgba(255,255,255,0.9)",
          palette.carmineLight + "CC",
          palette.carmine + "55",
          "transparent",
        ]}
        locations={[0, 0.18, 0.34, 0.46, 0.5, 0.56, 0.72, 1]}
        style={{
          position: "absolute",
          left: 0,
          right: 0,
          top: -BAND / 2,
          height: BAND,
          transform: [{ translateY: lineY }],
        }}
      />
    </Pressable>
  );
}
