import type { ReactNode } from "react";
import { Text, View } from "react-native";
import { fonts, radius, type, useTheme } from "../../theme/brand";

/** Floating details panel over the map (replaces v1's full-width bottom bar). */
export function InfoCard({
  title,
  line,
  actions,
}: {
  title: string;
  line: string;
  actions?: ReactNode;
}) {
  const t = useTheme();
  return (
    <View
      style={{
        flex: 1,
        backgroundColor: t.surface + "EB",
        borderWidth: 1,
        borderColor: t.border,
        borderRadius: radius.md,
        paddingHorizontal: 16,
        paddingVertical: 14,
      }}
    >
      <Text
        numberOfLines={1}
        style={{ fontFamily: fonts.bold, fontSize: 18, letterSpacing: -0.4, color: t.text }}
      >
        {title}
      </Text>
      <Text style={[type.body, { color: t.textSecondary, marginTop: 4 }]}>{line}</Text>
      {actions ? <View style={{ flexDirection: "row", gap: 8, marginTop: 12 }}>{actions}</View> : null}
    </View>
  );
}
