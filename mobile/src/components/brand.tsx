import { Pressable, StyleSheet, Text, View } from "react-native";
import {
  fonts,
  radius,
  spacing,
  type,
  useTheme,
  useThemeMode,
  ThemeMode,
} from "../theme/brand";

// Small tracked label, e.g. "LAST VERIFIED"
export function Label({ children }: { children: string }) {
  const t = useTheme();
  return (
    <Text style={[type.label, { color: t.textTertiary }]}>{children}</Text>
  );
}

// Screen header: small label, carmine title, hairline divider
export function PageHeader({ index, title }: { index: string; title: string }) {
  const t = useTheme();
  return (
    <View style={{ paddingHorizontal: spacing.lg, paddingTop: spacing.lg }}>
      <Label>{index}</Label>
      <Text
        style={[
          type.pageTitle,
          { color: t.accentOnSurface, marginTop: spacing.sm },
        ]}
      >
        {title}
      </Text>
      <View
        style={{
          height: StyleSheet.hairlineWidth,
          backgroundColor: t.hairline,
          marginTop: spacing.lg,
        }}
      />
    </View>
  );
}

// Carmine dash + text (amenities, house rules)
export function DashItem({ children }: { children: string }) {
  const t = useTheme();
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
      <View style={{ width: 20, height: 1, backgroundColor: t.accent }} />
      <Text style={[type.caption, { color: t.textSecondary }]}>{children}</Text>
    </View>
  );
}

// Solid carmine button
export function PrimaryButton({
  label,
  onPress,
}: {
  label: string;
  onPress: () => void;
}) {
  const t = useTheme();
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => ({
        backgroundColor: pressed ? t.accentPressed : t.accent,
        borderRadius: radius.md,
        paddingVertical: 16,
        paddingHorizontal: 20,
        alignItems: "center",
        transform: [{ scale: pressed ? 0.98 : 1 }],
      })}
    >
      <Text style={[type.button, { color: t.onAccent }]}>{label}</Text>
    </Pressable>
  );
}

// Giant faint Japanese character behind a screen
export function GhostKanji({ char }: { char: string }) {
  const t = useTheme();
  return (
    <Text
      pointerEvents="none"
      style={{
        position: "absolute",
        right: -40,
        top: 90,
        fontFamily: fonts.jpLight,
        fontSize: 180,
        lineHeight: 180,
        color: t.text,
        opacity: 0.03,
      }}
    >
      {char}
    </Text>
  );
}

// System / Light / Dark switch for Settings
export function ThemeSwitch() {
  const t = useTheme();
  const { mode, setMode } = useThemeMode();
  const options: { value: ThemeMode; label: string }[] = [
    { value: "system", label: "System" },
    { value: "light", label: "Light" },
    { value: "dark", label: "Dark" },
  ];
  return (
    <View
      style={{
        flexDirection: "row",
        borderWidth: 1,
        borderColor: t.border,
        borderRadius: radius.md,
        overflow: "hidden",
      }}
    >
      {options.map((o) => {
        const active = mode === o.value;
        return (
          <Pressable
            key={o.value}
            onPress={() => setMode(o.value)}
            style={{
              flex: 1,
              paddingVertical: 12,
              alignItems: "center",
              backgroundColor: active ? t.accent : "transparent",
            }}
          >
            <Text
              style={[
                type.button,
                { color: active ? t.onAccent : t.textSecondary },
              ]}
            >
              {o.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}
