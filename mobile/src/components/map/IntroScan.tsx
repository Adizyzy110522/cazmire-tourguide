import { Animated, Pressable, StyleSheet, useWindowDimensions } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { palette, useTheme } from "../../theme/brand";

const BAND = 140;
const AnimatedGradient = Animated.createAnimatedComponent(LinearGradient);

/**
 * The opening neon scan: a cover over the map whose top edge follows a
 * carmine scan band (white-hot core) moving top → bottom. Tap anywhere to skip.
 *
 * No colour-inverting blend: on Android, React Native draws a blended view in
 * an isolated layer with its siblings only, so it can never blend with the
 * map (it would just tint the cover). The neon road layers carry the effect.
 */
export function IntroScan({ progress, onSkip }: { progress: Animated.Value; onSkip: () => void }) {
  const t = useTheme();
  const { height } = useWindowDimensions();

  const lineY = progress.interpolate({ inputRange: [0, 1], outputRange: [0, height + BAND / 2] });

  return (
    <Pressable
      testID="intro-scan"
      accessibilityLabel="Skip intro"
      onPress={onSkip}
      style={StyleSheet.absoluteFill}
    >
      {/* unrevealed part of the screen, below the scan line */}
      <Animated.View
        style={{
          position: "absolute",
          left: 0,
          right: 0,
          top: 0,
          height,
          backgroundColor: t.background,
          transform: [{ translateY: lineY }],
        }}
      />
      {/* the scan band, centred on the line */}
      <AnimatedGradient
        testID="intro-band"
        pointerEvents="none"
        colors={[
          "transparent",
          palette.carmine + "99",
          palette.carmineLight,
          "rgba(255,255,255,0.95)",
          palette.carmineLight,
          "transparent",
        ]}
        locations={[0, 0.3, 0.46, 0.5, 0.56, 1]}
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
