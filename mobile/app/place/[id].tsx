import { ReactElement, useEffect, useRef, useState } from "react";
import {
  Animated,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { Feather } from "@expo/vector-icons";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  fonts,
  motion,
  palette,
  radius,
  type,
  useTheme,
} from "../../src/theme/brand";
import { getPlace } from "../../src/data/mock";

// ---- Tuning knobs for the hero mask ----
const HERO_HEIGHT = 0.42; // share of screen height
const FADE_START = 0.38; // where the fade into the background begins (0 = top, 1 = bottom of hero)
const GAP = 6; // spacing between bento images

type Stops = readonly [string, string, ...string[]];
type Locs = readonly [number, number, ...number[]];

// Eased (smoothstep) alpha ramp: no visible edge where the photo meets the background
const hex = (a: number) =>
  Math.round(a * 255)
    .toString(16)
    .padStart(2, "0");
const easedFade = (color: string, steps = 10) => {
  const alphas = Array.from({ length: steps }, (_, i) => {
    const x = i / (steps - 1);
    return x * x * (3 - 2 * x);
  });
  return {
    colors: alphas.map((a) => `${color}${hex(a)}`) as unknown as Stops,
    locations: alphas.map((_, i) => i / (steps - 1)) as unknown as Locs,
  };
};

const Pic = ({ uri, w, h }: { uri: string; w: number; h: number }) => (
  <Image
    source={{ uri }}
    contentFit="cover"
    transition={250}
    style={{
      width: w,
      height: h,
      borderRadius: radius.sm,
      backgroundColor: palette.inkSurface,
    }}
  />
);

// Bento: repeating rows of [1 big + 2 stacked] → [2 side by side] → [1 wide]. The big row flips sides each cycle.
function Bento({ images, width }: { images: string[]; width: number }) {
  const rows: ReactElement[] = [];
  const order = ["hero", "pair", "wide"] as const;
  let i = 0;
  let n = 0;

  while (i < images.length) {
    const left = images.length - i;
    let kind: "hero" | "pair" | "wide" = order[n % 3];
    const flip = Math.floor(n / 3) % 2 === 1;
    n++;
    if (kind === "hero" && left < 3) kind = left === 2 ? "pair" : "wide";
    if (kind === "pair" && left < 2) kind = "wide";

    if (kind === "hero") {
      const bigW = (width - GAP) * 0.62;
      const smallW = width - GAP - bigW;
      const bigH = bigW * 1.1;
      const smallH = (bigH - GAP) / 2;
      rows.push(
        <View
          key={`r${n}`}
          style={{ flexDirection: flip ? "row-reverse" : "row", gap: GAP }}
        >
          <Pic uri={images[i]} w={bigW} h={bigH} />
          <View style={{ gap: GAP }}>
            <Pic uri={images[i + 1]} w={smallW} h={smallH} />
            <Pic uri={images[i + 2]} w={smallW} h={smallH} />
          </View>
        </View>,
      );
      i += 3;
    } else if (kind === "pair") {
      const w = (width - GAP) / 2;
      rows.push(
        <View key={`r${n}`} style={{ flexDirection: "row", gap: GAP }}>
          <Pic uri={images[i]} w={w} h={w * 0.9} />
          <Pic uri={images[i + 1]} w={w} h={w * 0.9} />
        </View>,
      );
      i += 2;
    } else {
      rows.push(
        <Pic key={`r${n}`} uri={images[i]} w={width} h={width * 0.52} />,
      );
      i += 1;
    }
  }
  return <View style={{ gap: GAP }}>{rows}</View>;
}

export default function PlaceScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const place = getPlace(id);
  const t = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const [slide, setSlide] = useState(0);
  const [tab, setTab] = useState<"images" | "details">("images");
  const indicator = useRef(new Animated.Value(0)).current;

  // Hero slideshow: expo-image cross-fades when the source changes
  useEffect(() => {
    if (!place) return;
    const timer = setInterval(
      () => setSlide((i) => (i + 1) % place.images.length),
      5000,
    );
    return () => clearInterval(timer);
  }, [place]);

  if (!place) return null;

  const heroH = height * HERO_HEIGHT;
  const colW = Math.min(width, 560); // keeps the layout tidy on wide web windows
  const inner = colW - 48;
  const fade = easedFade(t.background);

  const pick = (next: "images" | "details") => {
    setTab(next);
    Animated.timing(indicator, {
      toValue: next === "images" ? 0 : 1,
      duration: motion.fast,
      easing: motion.ease,
      useNativeDriver: true,
    }).start();
  };

  const details: [string, string][] = [
    ["Type", place.category],
    ["Hours", place.hours],
    ["Closed", place.closedDays],
    ["Fees", place.fee],
    ["Contact", place.contact],
    ["Policies", place.policies],
    ["Last verified", place.verified],
  ];

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: t.background }}
      contentContainerStyle={{ paddingBottom: insets.bottom + 40 }}
    >
      {/* Hero: photo + soft top scrim (for the back arrow) + eased fade into the background */}
      <View style={{ height: heroH }}>
        <Image
          source={{ uri: place.images[slide] }}
          contentFit="cover"
          transition={900}
          style={StyleSheet.absoluteFill}
        />
        <LinearGradient
          colors={[
            "rgba(23,23,23,0.55)",
            "rgba(23,23,23,0.28)",
            "rgba(23,23,23,0.08)",
            "rgba(23,23,23,0)",
          ]}
          locations={[0, 0.35, 0.7, 1]}
          style={{
            position: "absolute",
            top: 0,
            left: 0,
            right: 0,
            height: heroH * 0.4,
          }}
        />
        <LinearGradient
          colors={fade.colors}
          locations={fade.locations}
          style={{
            position: "absolute",
            left: 0,
            right: 0,
            bottom: 0,
            top: heroH * FADE_START,
          }}
        />
        <Pressable
          onPress={() =>
            router.canGoBack()
              ? router.back()
              : router.replace(`/area/${place.areaId}`)
          }
          hitSlop={12}
          style={{ position: "absolute", top: insets.top + 16, left: 24 }}
        >
          <Feather name="arrow-left" size={28} color={palette.parchment} />
        </Pressable>
        <Text
          style={{
            position: "absolute",
            left: 24,
            right: 24,
            bottom: 20,
            fontFamily: fonts.bold,
            fontSize: 34,
            letterSpacing: -1.2,
            color: t.text,
          }}
        >
          {place.name}
        </Text>
      </View>

      {/* Tabs */}
      <View style={{ width: colW, alignSelf: "center", paddingHorizontal: 24 }}>
        <View style={{ flexDirection: "row" }}>
          {(["images", "details"] as const).map((k) => (
            <Pressable
              key={k}
              onPress={() => pick(k)}
              style={{ flex: 1, paddingVertical: 14, alignItems: "center" }}
            >
              <Text
                style={[
                  type.button,
                  { color: tab === k ? t.text : t.textTertiary },
                ]}
              >
                {k === "images" ? "Images" : "Details"}
              </Text>
            </Pressable>
          ))}
        </View>
        <View style={{ height: 2, backgroundColor: t.hairline }}>
          <Animated.View
            style={{
              width: inner / 2,
              height: 2,
              backgroundColor: t.accent,
              transform: [
                {
                  translateX: indicator.interpolate({
                    inputRange: [0, 1],
                    outputRange: [0, inner / 2],
                  }),
                },
              ],
            }}
          />
        </View>
      </View>

      {/* Tab content */}
      <View
        style={{
          width: colW,
          alignSelf: "center",
          paddingHorizontal: 24,
          paddingTop: 20,
        }}
      >
        {tab === "images" ? (
          <Bento images={place.images} width={inner} />
        ) : (
          <View>
            {details.map(([label, value]) => (
              <View
                key={label}
                style={{
                  flexDirection: "row",
                  gap: 16,
                  paddingVertical: 16,
                  borderBottomWidth: StyleSheet.hairlineWidth,
                  borderBottomColor: t.hairline,
                }}
              >
                <Text
                  style={[
                    type.label,
                    { width: 104, paddingTop: 3, color: t.textTertiary },
                  ]}
                >
                  {label}
                </Text>
                <Text style={[type.body, { flex: 1, color: t.text }]}>
                  {value}
                </Text>
              </View>
            ))}
          </View>
        )}
      </View>
    </ScrollView>
  );
}
