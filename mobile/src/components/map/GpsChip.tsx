import { memo } from "react";
import { Text, View } from "react-native";
import { radius, type, useTheme, useThemeMode } from "../../theme/brand";
import { GPS_STATUS_TEXT, gpsColor, type GpsQuality, type GpsStatus } from "../../map/gps";
import { SatelliteIcon } from "./SatelliteIcon";

export const GpsChip = memo(function GpsChip({ status, quality }: { status: GpsStatus; quality: GpsQuality }) {
  const t = useTheme();
  const { isDark } = useThemeMode();
  const color = quality === "none" && status !== "failed" ? t.textSecondary : gpsColor(
    status === "failed" ? "low" : quality,
    isDark,
  );
  return (
    <View
      accessibilityRole="text"
      accessibilityLabel={GPS_STATUS_TEXT[status]}
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: 8,
        paddingHorizontal: 12,
        height: 36,
        borderRadius: radius.dot,
        backgroundColor: t.surface + "EB",
        borderWidth: 1,
        borderColor: t.border,
      }}
    >
      <SatelliteIcon status={status} color={color} />
      <Text style={[type.caption, { color: t.text }]}>{GPS_STATUS_TEXT[status]}</Text>
    </View>
  );
});
