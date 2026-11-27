import { memo, useMemo } from "react";
import { Animated } from "react-native";
import Svg, { Path } from "react-native-svg";
import { Marker } from "@maplibre/maplibre-react-native";
import { palette } from "../../theme/brand";
import type { LngLat } from "../../map/geo";
import { useHeading } from "../../map/useHeading";

const SIZE = 72;
const C = SIZE / 2;
// chevron tip 26 px above the centre, clear of the user dot (≈10 px)
const CHEVRON = `M${C - 7} ${C - 17} L${C} ${C - 26} L${C + 7} ${C - 17}`;

/**
 * A thin chevron floating ahead of the user dot, pointing where the top of
 * the phone points. Drawn as a view on the map (not a map symbol) so it turns
 * at display rate with the shared animated heading, without restyling the
 * map. The map is kept north-up, so no bearing correction is needed.
 */
export const HeadingArrow = memo(function HeadingArrow({ position }: { position: LngLat | null }) {
  const { heading, angle } = useHeading(true);
  const rotate = useMemo(
    () => angle.interpolate({ inputRange: [0, 1], outputRange: ["0deg", "1deg"], extrapolate: "extend" }),
    [angle],
  );
  if (!position || heading === null) return null;
  return (
    <Marker id="heading" lngLat={position} anchor="center">
      <Animated.View
        testID="heading-arrow"
        pointerEvents="none"
        style={{ width: SIZE, height: SIZE, transform: [{ rotate }] }}
      >
        <Svg width={SIZE} height={SIZE}>
          <Path d={CHEVRON} stroke="#FFFFFF" strokeWidth={5} strokeLinecap="round" strokeLinejoin="round" fill="none" />
          <Path d={CHEVRON} stroke={palette.carmine} strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" fill="none" />
        </Svg>
      </Animated.View>
    </Marker>
  );
});
