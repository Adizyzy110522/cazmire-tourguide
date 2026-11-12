import { ReactElement, ReactNode, useEffect, useRef, useState } from "react";
import {
  Animated,
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
  ViewStyle,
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

// ---- Layout knobs (shares of screen height) ----
const LOCK_HEIGHT = 0.6; // the photo stays locked over the top 60%
const SPACER = 0.2; // empty space above the title (shows the photo)
const FADE = 0.14; // photo fades into the page here; the title sits in this band
const GAP = 6; // spacing between bento images

type Stops = readonly [string, string, ...string[]];
type Locs = readonly [number, number, ...number[]];

// Eased (smoothstep) alpha ramp: no visible edge where the photo meets the page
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

// Intro animation: fades in and rises, with an optional delay
function Reveal({
  delay = 0,
  children,
  style,
}: {
  delay?: number;
  children: ReactNode;
  style?: ViewStyle;
}) {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(v, {
      toValue: 1,
      duration: motion.base,
      delay,
      easing: motion.ease,
      useNativeDriver: true,
    }).start();
  }, [v, delay]);
  return (
    <Animated.View
      style={[
        style,
        {
          opacity: v,
          transform: [
            {
              translateY: v.interpolate({
                inputRange: [0, 1],
                outputRange: [18, 0],
              }),
            },
          ],
        },
      ]}
    >
      {children}
    </Animated.View>
  );
}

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

// Bento rows: [1 big + 2 stacked] → [2 side by side] → [1 wide]. The big row flips sides each cycle.
function Bento({
  images,
  width,
  baseDelay,
}: {
  images: string[];
  width: number;
  baseDelay: number;
}) {
  const rows: ReactElement[] = [];
  const order = ["hero", "pair", "wide"] as const;
  const add = (el: ReactElement) =>
    rows.push(
      <Reveal key={`r${rows.length}`} delay={baseDelay + rows.length * 80}>
        {el}
      </Reveal>,
    );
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
      add(
        <View style={{ flexDirection: flip ? "row-reverse" : "row", gap: GAP }}>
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
      add(
        <View style={{ flexDirection: "row", gap: GAP }}>
          <Pic uri={images[i]} w={w} h={w * 0.9} />
          <Pic uri={images[i + 1]} w={w} h={w * 0.9} />
        </View>,
      );
      i += 2;
    } else {
      add(<Pic uri={images[i]} w={width} h={width * 0.52} />);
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
  const [entered, setEntered] = useState(false); // false during the page intro, true afterwards
  const indicator = useRef(new Animated.Value(0)).current;
  const intro = useRef(new Animated.Value(0)).current;
  const scrollY = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.timing(intro, {
      toValue: 1,
      duration: 1400,
      easing: motion.ease,
      useNativeDriver: true,
    }).start();
    const timer = setTimeout(() => setEntered(true), 1400);
    return () => clearTimeout(timer);
  }, [intro]);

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

  const lockH = height * LOCK_HEIGHT;
  const spacerH = height * SPACER;
  const fadeH = height * FADE;
  const colW = Math.min(width, 560); // keeps the layout tidy on wide web windows
  const inner = colW - 48;
  const fade = easedFade(t.background);
  const baseDelay = entered ? 40 : 520;

  // Photo: zooms out slightly as you start to scroll, then stays locked
  const scrollScale = scrollY.interpolate({
    inputRange: [-150, 0, spacerH],
    outputRange: [1.22, 1.08, 1],
    extrapolate: "clamp",
  });
  const introScale = intro.interpolate({
    inputRange: [0, 1],
    outputRange: [1.12, 1],
  });
  const scale = Animated.multiply(introScale, scrollScale);
  const onScroll = Animated.event(
    [{ nativeEvent: { contentOffset: { y: scrollY } } }],
    { useNativeDriver: true },
  );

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
    <View style={{ flex: 1, backgroundColor: t.background }}>
      {/* Locked photo layer (does not scroll) */}
      <Animated.View
        pointerEvents="none"
        style={{
          position: "absolute",
          top: 0,
          left: 0,
          right: 0,
          height: lockH,
          overflow: "hidden",
          opacity: intro,
        }}
      >
        <Animated.View
          style={[StyleSheet.absoluteFill, { transform: [{ scale }] }]}
        >
          <Image
            source={{ uri: place.images[slide] }}
            contentFit="cover"
            transition={900}
            style={StyleSheet.absoluteFill}
          />
        </Animated.View>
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
            height: lockH * 0.4,
          }}
        />
      </Animated.View>

      {/* Scrolling layer: transparent spacer, fade band with the title, then the page body */}
      <Animated.ScrollView
        onScroll={onScroll}
        scrollEventThrottle={16}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 0 }}
      >
        <View style={{ height: spacerH }} />

        <View style={{ height: fadeH, justifyContent: "flex-end" }}>
          <LinearGradient
            colors={fade.colors}
            locations={fade.locations}
            style={StyleSheet.absoluteFill}
          />
          <Reveal
            delay={260}
            style={{ paddingHorizontal: 24, paddingBottom: 6 }}
          >
            <Text
              style={{
                fontFamily: fonts.bold,
                fontSize: 34,
                letterSpacing: -1.2,
                color: t.text,
              }}
            >
              {place.name}
            </Text>
          </Reveal>
        </View>

        <View
          style={{
            backgroundColor: t.background,
            minHeight: height,
            paddingBottom: insets.bottom + 40,
          }}
        >
          {/* Tabs */}
          <Reveal
            delay={420}
            style={{ width: colW, alignSelf: "center", paddingHorizontal: 24 }}
          >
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
          </Reveal>

          {/* Tab content: each row animates in, and again whenever you switch tabs */}
          <View
            style={{
              width: colW,
              alignSelf: "center",
              paddingHorizontal: 24,
              paddingTop: 20,
            }}
          >
            {tab === "images" ? (
              <Bento
                images={place.images}
                width={inner}
                baseDelay={baseDelay}
              />
            ) : (
              <View>
                {details.map(([label, value], idx) => (
                  <Reveal key={label} delay={baseDelay + idx * 70}>
                    <View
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
                  </Reveal>
                ))}
              </View>
            )}
          </View>
        </View>
      </Animated.ScrollView>

      {/* Back button stays fixed. The dark chip keeps it visible over the light page. */}
      <Reveal
        delay={150}
        style={{ position: "absolute", top: insets.top + 12, left: 20 }}
      >
        <Pressable
          onPress={() =>
            router.canGoBack()
              ? router.back()
              : router.replace(`/area/${place.areaId}`)
          }
          hitSlop={8}
          style={{
            width: 40,
            height: 40,
            borderRadius: radius.md,
            backgroundColor: "rgba(23,23,23,0.45)",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Feather name="arrow-left" size={22} color={palette.parchment} />
        </Pressable>
      </Reveal>
    </View>
  );
}
