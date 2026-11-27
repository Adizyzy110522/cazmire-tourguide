import { memo, useEffect, useMemo, useRef } from "react";
import { Animated, Easing, Text, View } from "react-native";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { fonts, palette, radius, useTheme } from "../../theme/brand";

const PIN = 40;
const RING = 22;

/** The destination pin: name label, marker, and a ring pulsing at its base. */
export const PulsingPin = memo(function PulsingPin({ name }: { name: string }) {
  const t = useTheme();
  const pulse = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const anim = Animated.loop(
      Animated.timing(pulse, {
        toValue: 1,
        duration: 1600,
        easing: Easing.out(Easing.quad),
        useNativeDriver: true,
      }),
    );
    anim.start();
    return () => anim.stop();
  }, [pulse]);
  const ring = useMemo(
    () => ({
      opacity: pulse.interpolate({ inputRange: [0, 1], outputRange: [0.7, 0] }),
      scale: pulse.interpolate({ inputRange: [0, 1], outputRange: [1, 2.2] }),
    }),
    [pulse],
  );

  return (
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
          marginBottom: 2,
        }}
      >
        <Text numberOfLines={1} style={{ fontFamily: fonts.semibold, fontSize: 12, color: t.text }}>
          {name}
        </Text>
      </View>
      <View style={{ width: PIN * 1.6, height: PIN, alignItems: "center" }}>
        {/* ring sits under the pin's point */}
        <Animated.View
          style={{
            position: "absolute",
            bottom: -RING / 2 + 2,
            width: RING,
            height: RING / 2.2,
            borderRadius: radius.dot,
            borderWidth: 2,
            borderColor: palette.carmine,
            backgroundColor: palette.carmine + "33",
            opacity: ring.opacity,
            transform: [{ scale: ring.scale }],
          }}
        />
        <MaterialCommunityIcons name="map-marker" size={PIN} color={palette.carmine} />
      </View>
    </View>
  );
});
