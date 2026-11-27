import { memo } from "react";
import { Text, View } from "react-native";
import { Feather } from "@expo/vector-icons";
import { fonts, radius, useTheme } from "../../theme/brand";

/** "You are in Hilongos, Leyte": a small pill under the GPS chip. */
export const HereLabel = memo(function HereLabel({ text }: { text: string }) {
  const t = useTheme();
  return (
    <View
      accessibilityRole="text"
      style={{
        alignSelf: "flex-start",
        flexDirection: "row",
        alignItems: "center",
        gap: 6,
        paddingHorizontal: 10,
        paddingVertical: 6,
        borderRadius: radius.dot,
        backgroundColor: t.surface + "EB",
        borderWidth: 1,
        borderColor: t.border,
      }}
    >
      <Feather name="map-pin" size={12} color={t.accentOnSurface} />
      <Text numberOfLines={1} style={{ fontFamily: fonts.semibold, fontSize: 12, color: t.text, flexShrink: 1 }}>
        {text}
      </Text>
    </View>
  );
});
