import { useEffect, useRef, useState } from "react";
import { Animated, Easing, Text } from "react-native";
import { fonts, radius, useTheme } from "../../theme/brand";

/** Small tooltip under the GPS chip; fades and slides in, and out when `text` clears. */
export function GpsTip({ text }: { text: string | null }) {
  const t = useTheme();
  const shown = useRef(new Animated.Value(0)).current;
  const [last, setLast] = useState(text);

  useEffect(() => {
    if (text) setLast(text);
    const a = Animated.timing(shown, {
      toValue: text ? 1 : 0,
      duration: text ? 260 : 220,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    });
    a.start(({ finished }) => finished && !text && setLast(null));
    return () => a.stop();
  }, [text, shown]);

  if (!last) return null;
  return (
    <Animated.View
      pointerEvents="none"
      accessibilityLiveRegion="polite"
      style={{
        alignSelf: "flex-start",
        marginTop: 8,
        opacity: shown,
        transform: [{ translateY: shown.interpolate({ inputRange: [0, 1], outputRange: [-6, 0] }) }],
        backgroundColor: t.text,
        borderRadius: radius.md,
        paddingHorizontal: 12,
        paddingVertical: 7,
      }}
    >
      <Text style={{ fontFamily: fonts.medium, fontSize: 12, color: t.background }}>{last}</Text>
    </Animated.View>
  );
}
