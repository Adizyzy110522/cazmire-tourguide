import { Animated, Pressable, StyleSheet, useWindowDimensions } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { palette, useTheme } from "../../theme/brand";

const BAND = 140;
const AnimatedGradient = Animated.createAnimatedComponent(LinearGradient);

/**
 * The opening neon scan: a cover over the map whose top edge follows a
 * carmine scan band moving top → bottom. The band uses a "difference" blend,
 * so the map under it shows inverted as it passes. Tap anywhere to skip.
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
        pointerEvents="none"
        colors={["transparent", palette.carmine, palette.carmineLight, "rgba(255,255,255,0.9)", "transparent"]}
        locations={[0, 0.35, 0.62, 0.72, 1]}
        style={{
          position: "absolute",
          left: 0,
          right: 0,
          top: -BAND / 2,
          height: BAND,
          mixBlendMode: "difference",
          transform: [{ translateY: lineY }],
        }}
      />
    </Pressable>
  );
}
