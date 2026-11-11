import {
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
  ViewStyle,
} from "react-native";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { Feather } from "@expo/vector-icons";
import {
  fonts,
  palette,
  radius,
  spacing,
  type,
  useTheme,
} from "../theme/brand";

// Dark tile with title bottom-left and arrow top-right (areas and places)
export function Card({
  title,
  image,
  onPress,
  style,
  large,
}: {
  title: string;
  image?: string;
  onPress: () => void;
  style?: ViewStyle;
  large?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        s.card,
        style,
        pressed && { opacity: 0.9, transform: [{ scale: 0.985 }] },
      ]}
    >
      {image ? (
        <>
          <Image
            source={{ uri: image }}
            style={StyleSheet.absoluteFill}
            contentFit="cover"
            transition={300}
          />
          <LinearGradient
            colors={["rgba(11,11,12,0)", "rgba(11,11,12,0.75)"]}
            style={StyleSheet.absoluteFill}
          />
        </>
      ) : null}
      <Feather
        name="arrow-up-right"
        size={20}
        color={palette.parchment}
        style={s.arrow}
      />
      <Text numberOfLines={2} style={large ? s.titleLarge : s.title}>
        {title}
      </Text>
    </Pressable>
  );
}

export function SearchField({
  value,
  onChangeText,
  style,
}: {
  value?: string;
  onChangeText?: (v: string) => void;
  style?: ViewStyle;
}) {
  const t = useTheme();
  return (
    <View
      style={[
        {
          flexDirection: "row",
          alignItems: "center",
          gap: 12,
          height: 50,
          borderWidth: 1,
          borderColor: t.text,
          borderRadius: radius.md,
          paddingHorizontal: 14,
        },
        style,
      ]}
    >
      <Feather name="search" size={20} color={t.text} />
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder="SEARCH HERE"
        placeholderTextColor={t.textDecor}
        autoCorrect={false}
        returnKeyType="search"
        style={{
          flex: 1,
          fontFamily: fonts.body,
          fontSize: 14,
          letterSpacing: 0.5,
          color: t.text,
        }}
      />
    </View>
  );
}

export function DetailRow({ label, value }: { label: string; value: string }) {
  const t = useTheme();
  return (
    <View style={{ marginBottom: spacing.md }}>
      <Text style={[type.label, { color: t.textTertiary }]}>{label}</Text>
      <Text style={[type.bodySmall, { color: t.text, marginTop: 4 }]}>
        {value}
      </Text>
    </View>
  );
}

const s = StyleSheet.create({
  card: {
    backgroundColor: palette.inkSurface,
    borderRadius: radius.md,
    overflow: "hidden",
    padding: 14,
    justifyContent: "flex-end",
  },
  arrow: { position: "absolute", top: 12, right: 12 },
  title: { fontFamily: fonts.medium, fontSize: 14, color: palette.parchment },
  titleLarge: {
    fontFamily: fonts.medium,
    fontSize: 16,
    letterSpacing: 1,
    color: palette.parchment,
    textTransform: "uppercase",
  },
});
