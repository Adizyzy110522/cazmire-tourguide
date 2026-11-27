import { useEffect, useMemo, useRef } from "react";
import { Animated, Easing, View } from "react-native";
import Svg, { G, Line, Path, Rect } from "react-native-svg";
import type { GpsStatus } from "../../map/gps";

// Original satellite glyph (body, two solar panels, dish) with two signal
// arcs whose animation tells the GPS state at a glance.

function useArcAnimation(status: GpsStatus) {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    v.stopAnimation();
    v.setValue(0);
    const t = (toValue: number, duration: number) =>
      Animated.timing(v, { toValue, duration, easing: Easing.inOut(Easing.quad), useNativeDriver: true });
    let anim: Animated.CompositeAnimation | null = null;
    if (status === "searching") anim = Animated.loop(t(1, 1200));
    else if (status === "located")
      anim = Animated.loop(Animated.sequence([t(1, 800), t(0, 800)]));
    else if (status === "unstable")
      anim = Animated.loop(
        Animated.sequence([t(1, 120), t(0.2, 90), t(1, 160), t(0, 420), t(0.8, 200), t(0.1, 300)]),
      );
    anim?.start();
    return () => anim?.stop();
  }, [status, v]);
  return v;
}

export function SatelliteIcon({
  status,
  color,
  size = 18,
}: {
  status: GpsStatus;
  color: string;
  size?: number;
}) {
  const v = useArcAnimation(status);
  const failed = status === "failed";

  // searching: arcs light up one after the other; others: both pulse/flicker together
  const { inner, outer } = useMemo(() => {
    const searching = status === "searching";
    return {
      inner: searching
        ? v.interpolate({ inputRange: [0, 0.3, 0.6, 1], outputRange: [0.15, 1, 0.15, 0.15] })
        : v.interpolate({ inputRange: [0, 1], outputRange: [0.35, 1] }),
      outer: searching
        ? v.interpolate({ inputRange: [0, 0.35, 0.65, 1], outputRange: [0.15, 0.15, 1, 0.15] })
        : v.interpolate({ inputRange: [0, 1], outputRange: [0.25, 1] }),
    };
  }, [status, v]);

  const arc = (d: string, opacity: Animated.AnimatedInterpolation<number>) => (
    <Animated.View style={{ position: "absolute", inset: 0, opacity }}>
      <Svg width={size} height={size} viewBox="0 0 24 24">
        <Path d={d} stroke={color} strokeWidth={1.8} strokeLinecap="round" fill="none" />
      </Svg>
    </Animated.View>
  );

  return (
    <View style={{ width: size, height: size }} accessibilityElementsHidden>
      <Svg width={size} height={size} viewBox="0 0 24 24" opacity={failed ? 0.4 : 1}>
        <G transform="rotate(-45 11 13)" stroke={color} strokeWidth={1.4} fill="none">
          <Rect x={8.5} y={10} width={5} height={6} rx={1} fill={color} />
          <Rect x={1.5} y={11} width={5.5} height={4} />
          <Line x1={4.25} y1={11} x2={4.25} y2={15} />
          <Rect x={15} y={11} width={5.5} height={4} />
          <Line x1={17.75} y1={11} x2={17.75} y2={15} />
          <Line x1={7} y1={13} x2={8.5} y2={13} />
          <Line x1={13.5} y1={13} x2={15} y2={13} />
          <Path d="M9 18.5 a2 2 0 0 0 4 0" />
        </G>
        {failed && <Line x1={3} y1={3} x2={21} y2={21} stroke={color} strokeWidth={2} strokeLinecap="round" />}
      </Svg>
      {!failed && arc("M15 5.5 a3.5 3.5 0 0 1 3.5 3.5", inner)}
      {!failed && arc("M15 2 a7 7 0 0 1 7 7", outer)}
    </View>
  );
}
