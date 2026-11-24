import { useCallback, useMemo, useRef, useState } from "react";
import {
  Animated,
  BackHandler,
  Easing,
  FlatList,
  Keyboard,
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import { Image, ImageSource } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { Feather, MaterialIcons } from "@expo/vector-icons";
import { useFocusEffect, useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { fonts, motion, radius, type, useTheme } from "../src/theme/brand";
import { Card, SearchField } from "../src/components/ui";
import { areas, places } from "../src/data/mock";

// Later these come from the admin panel. Add as many as you like.
const phrases = [
  "Asa ta ron?",
  "WGT Migo?",
  "Arat na!",
  "Uban ko bi?",
  "Laag ta bai!",
];
const pickOther = (cur: string) => {
  const o = phrases.filter((p) => p !== cur);
  return o[Math.floor(Math.random() * o.length)];
};

// Put your beach photo in assets/home-bg.jpg and use: require('../assets/home-bg.jpg')
const background: ImageSource | null = null;

const GREET_H = 46; // greeting line height
const PAD = 32; // side padding for the search bar and results
const inOut = Easing.bezier(0.65, 0, 0.35, 1); // "easy ease": slow start, slow end
const useVal = (v: number) => useRef(new Animated.Value(v)).current;

// true after the full intro has played once. Lives outside the component, so it
// survives navigating away and back, and resets only when the app restarts.
let introPlayed = false;

export default function Home() {
  const t = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const [phrase, setPhrase] = useState(phrases[0]);
  const [isOpen, setIsOpen] = useState(false);
  const [q, setQ] = useState("");
  const [searching, setSearching] = useState(false); // results mode
  const leaving = useRef(false);
  const inResults = useRef(false);

  const gFade = useVal(0); // greeting fades in (launch only)
  const mid = useVal(1); // 1 = greeting at screen middle, 0 = resting place (launch only)
  const grow = useVal(0); // search border grows from the middle (launch only)
  const inner = useVal(0); // search icon + text, after the border has finished
  const ctl = useVal(0); // gear + show-areas button
  const appear = useVal(1); // plain fade-in used when coming back to Home
  const exit = useVal(0); // out animation, 0 → 1
  const open = useVal(0); // areas panel
  const liftV = useVal(0); // lifts the greeting + search bar while the areas panel is open
  const fade = useVal(1); // phrase swap fade
  const top = useVal(0); // 0 = greeting + search at rest, 1 = moved up to the top (results mode)
  const res = useVal(0); // results fade in

  const closeSearch = useCallback(() => {
    if (!inResults.current) return;
    inResults.current = false;
    Keyboard.dismiss();
    // results fade out, then the greeting and search bar travel back down
    Animated.timing(res, {
      toValue: 0,
      duration: 300,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start(() => {
      setQ("");
      setSearching(false);
      Animated.timing(top, {
        toValue: 0,
        duration: 750,
        easing: inOut,
        useNativeDriver: true,
      }).start();
    });
  }, [res, top]);

  useFocusEffect(
    useCallback(() => {
      const first = !introPlayed;
      introPlayed = true;
      const restoring = inResults.current; // coming back to results after opening a place

      leaving.current = false;
      exit.setValue(0);
      fade.setValue(1);
      setPhrase(pickOther);
      if (!restoring) {
        setQ("");
        setIsOpen(false);
        setSearching(false);
        open.setValue(0);
        liftV.setValue(0);
        top.setValue(0);
        res.setValue(0);
      }

      let anim: Animated.CompositeAnimation;
      if (first) {
        // App launch: the full choreography
        appear.setValue(1);
        [gFade, grow, inner, ctl].forEach((v) => v.setValue(0));
        mid.setValue(1);
        anim = Animated.sequence([
          Animated.timing(gFade, {
            toValue: 1,
            duration: 700,
            easing: Easing.out(Easing.cubic),
            useNativeDriver: true,
          }),
          Animated.delay(120),
          Animated.parallel([
            Animated.timing(mid, {
              toValue: 0,
              duration: 850,
              easing: inOut,
              useNativeDriver: true,
            }),
            Animated.sequence([
              Animated.delay(550),
              Animated.timing(grow, {
                toValue: 1,
                duration: 750,
                easing: motion.ease,
                useNativeDriver: true,
              }),
            ]),
          ]),
          Animated.delay(60),
          // icon + text only appear once the border has finished growing
          Animated.timing(inner, {
            toValue: 1,
            duration: 450,
            easing: Easing.out(Easing.cubic),
            useNativeDriver: true,
          }),
          Animated.timing(ctl, {
            toValue: 1,
            duration: 450,
            useNativeDriver: true,
          }),
        ]);
      } else {
        // Coming back from another page: everything is in place, it just fades in
        [gFade, grow, inner, ctl].forEach((v) => v.setValue(1));
        mid.setValue(0);
        appear.setValue(0);
        anim = Animated.timing(appear, {
          toValue: 1,
          duration: 500,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        });
      }
      anim.start();

      // Greeting swaps every 5 seconds while Home is showing
      const id = setInterval(() => {
        Animated.timing(fade, {
          toValue: 0,
          duration: 500,
          useNativeDriver: true,
        }).start(({ finished }) => {
          if (!finished) return;
          setPhrase(pickOther);
          Animated.timing(fade, {
            toValue: 1,
            duration: 700,
            useNativeDriver: true,
          }).start();
        });
      }, 5000);

      // Android back button closes the results first
      const sub = BackHandler.addEventListener("hardwareBackPress", () => {
        if (inResults.current) {
          closeSearch();
          return true;
        }
        return false;
      });

      return () => {
        anim.stop();
        clearInterval(id);
        sub.remove();
      };
    }, [
      gFade,
      mid,
      grow,
      inner,
      ctl,
      appear,
      exit,
      open,
      liftV,
      fade,
      top,
      res,
      closeSearch,
    ]),
  );

  // Out animation, then go (cards, gear, results)
  const leave = (go: () => void) => {
    if (leaving.current) return;
    leaving.current = true;
    Keyboard.dismiss();
    Animated.timing(exit, {
      toValue: 1,
      duration: 650,
      easing: inOut,
      useNativeDriver: true,
    }).start(() => go());
  };

  // Enter on the search bar: greeting + bar glide up to the top, then the results fade in below
  const submit = () => {
    const term = q.trim();
    if (!term) return;
    Keyboard.dismiss();
    if (inResults.current) return;
    inResults.current = true;
    setSearching(true);
    setIsOpen(false);
    Animated.sequence([
      Animated.parallel([
        Animated.timing(top, {
          toValue: 1,
          duration: 750,
          easing: inOut,
          useNativeDriver: true,
        }),
        // same speed as the move to the top, so the bar glides straight up and never dips
        Animated.timing(liftV, {
          toValue: 0,
          duration: 750,
          easing: inOut,
          useNativeDriver: true,
        }),
        // the area cards close and fade down
        Animated.timing(open, {
          toValue: 0,
          duration: 650,
          easing: motion.ease,
          useNativeDriver: true,
        }),
      ]),
      Animated.timing(res, {
        toValue: 1,
        duration: 450,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
    ]).start();
  };

  const toggle = () => {
    const to = isOpen ? 0 : 1;
    Animated.parallel([
      Animated.timing(open, {
        toValue: to,
        duration: 650,
        easing: motion.ease,
        useNativeDriver: true,
      }),
      Animated.timing(liftV, {
        toValue: to,
        duration: 650,
        easing: motion.ease,
        useNativeDriver: true,
      }),
    ]).start();
    setIsOpen(!isOpen);
  };

  // Matches place name, type (e.g. "resort") or area name
  const results = useMemo(() => {
    const s = q.trim().toLowerCase();
    if (!s) return [];
    const areaName = (id: string) => areas.find((a) => a.id === id)?.name ?? "";
    return places.filter((p) =>
      `${p.name} ${p.category} ${areaName(p.areaId)}`.toLowerCase().includes(s),
    );
  }, [q]);

  // ---- positions ----
  const greetTop = height * 0.34;
  const dy = height * 0.5 - (greetTop + GREET_H / 2); // resting place → screen middle
  const greetDy = insets.top + 29 - (greetTop + GREET_H / 2); // resting place → top row
  const searchDy = insets.top + 68 - (greetTop + GREET_H + 20); // resting place → under the greeting at the top
  const resultsTop = insets.top + 68 + 50 + 16;

  const outFade = exit.interpolate({ inputRange: [0, 1], outputRange: [1, 0] });
  const exitUp = exit.interpolate({
    inputRange: [0, 1],
    outputRange: [0, -28],
  });
  const lift = liftV.interpolate({
    inputRange: [0, 1],
    outputRange: [0, -height * 0.23],
  });
  const midY = mid.interpolate({ inputRange: [0, 1], outputRange: [0, dy] });
  const greetUp = top.interpolate({
    inputRange: [0, 1],
    outputRange: [0, greetDy],
  });
  const searchUp = top.interpolate({
    inputRange: [0, 1],
    outputRange: [0, searchDy],
  });
  const greetScale = top.interpolate({
    inputRange: [0, 1],
    outputRange: [1, 0.82],
  });
  const idleOnly = top.interpolate({
    inputRange: [0, 0.6],
    outputRange: [1, 0],
    extrapolate: "clamp",
  });

  // Every element's opacity = its own intro value × out animation × the return fade-in
  const shown = Animated.multiply(outFade, appear);
  const greetOpacity = Animated.multiply(Animated.multiply(gFade, fade), shown);
  const frameOpacity = Animated.multiply(
    grow.interpolate({
      inputRange: [0, 0.25],
      outputRange: [0, 1],
      extrapolate: "clamp",
    }),
    shown,
  );
  const frameScale = Animated.multiply(
    grow,
    exit.interpolate({ inputRange: [0, 1], outputRange: [1, 0.6] }),
  );
  const contentOpacity = Animated.multiply(inner, shown);
  const ctlOpacity = Animated.multiply(ctl, shown);
  const buttonOpacity = Animated.multiply(ctlOpacity, idleOnly);
  const backOpacity = Animated.multiply(top, shown);
  const resultsOpacity = Animated.multiply(res, outFade);

  return (
    <View style={{ flex: 1, backgroundColor: t.background }}>
      {background && (
        <Animated.View
          pointerEvents="none"
          style={[
            StyleSheet.absoluteFill,
            {
              opacity: Animated.multiply(
                Animated.multiply(gFade, shown),
                idleOnly,
              ),
            },
          ]}
        >
          <Image
            source={background}
            contentFit="cover"
            style={{
              position: "absolute",
              bottom: 0,
              left: 0,
              right: 0,
              height: height * 0.55,
              opacity: 0.55,
            }}
          />
          <LinearGradient
            colors={[t.background, `${t.background}00`]}
            style={{
              position: "absolute",
              bottom: 0,
              left: 0,
              right: 0,
              height: height * 0.55,
            }}
          />
        </Animated.View>
      )}

      {/* Results (fade in below the search bar) */}
      <Animated.View
        pointerEvents={searching ? "auto" : "none"}
        style={{
          position: "absolute",
          top: resultsTop,
          left: 0,
          right: 0,
          bottom: 0,
          opacity: resultsOpacity,
        }}
      >
        {searching && (
          <FlatList
            data={results}
            numColumns={2}
            keyExtractor={(p) => p.id}
            keyboardShouldPersistTaps="handled"
            columnWrapperStyle={{ gap: 12 }}
            contentContainerStyle={{
              paddingHorizontal: PAD,
              paddingBottom: insets.bottom + 24,
              gap: 12,
            }}
            ListHeaderComponent={
              q.trim() ? (
                <Text
                  style={[
                    type.label,
                    { color: t.textTertiary, marginBottom: 4 },
                  ]}
                >
                  {results.length} {results.length === 1 ? "result" : "results"}
                </Text>
              ) : undefined
            }
            ListEmptyComponent={
              <Text style={[type.body, { color: t.textSecondary }]}>
                {q.trim()
                  ? `Nothing matches “${q.trim()}”. Try a place, an area, or a type like “resort”.`
                  : "Type a place, an area, or a type like “resort”."}
              </Text>
            }
            renderItem={({ item }) => (
              <Card
                style={{ flex: 1, aspectRatio: 1.29, borderRadius: 0 }}
                title={item.name}
                image={item.images[0]}
                onPress={() => leave(() => router.push(`/place/${item.id}`))}
              />
            )}
          />
        )}
      </Animated.View>

      {/* Back arrow: only in results mode */}
      <Animated.View
        pointerEvents={searching ? "auto" : "none"}
        style={{
          position: "absolute",
          top: insets.top + 16,
          left: 24,
          opacity: backOpacity,
        }}
      >
        <Pressable onPress={closeSearch} hitSlop={12}>
          <Feather name="arrow-left" size={26} color={t.text} />
        </Pressable>
      </Animated.View>

      <Animated.View
        style={{
          position: "absolute",
          top: insets.top + 16,
          right: 24,
          opacity: ctlOpacity,
          flexDirection: "row",
          alignItems: "center",
          gap: 20,
        }}
      >
        {/* Report to Dev: hidden in results mode, where the back arrow takes the left side */}
        <Animated.View
          pointerEvents={searching ? "none" : "auto"}
          style={{ opacity: idleOnly }}
        >
          <Pressable
            onPress={() => leave(() => router.push("/report"))}
            hitSlop={12}
            accessibilityLabel="Report to Dev"
          >
            <MaterialIcons name="support-agent" size={28} color={t.text} />
          </Pressable>
        </Animated.View>
        <Pressable
          onPress={() => leave(() => router.push("/settings"))}
          hitSlop={12}
          accessibilityLabel="Settings"
        >
          <Feather name="settings" size={26} color={t.text} />
        </Pressable>
      </Animated.View>

      {/* Greeting */}
      <Animated.View
        pointerEvents="none"
        style={{
          position: "absolute",
          top: greetTop,
          left: 0,
          right: 0,
          alignItems: "center",
          paddingHorizontal: 64,
          opacity: greetOpacity,
          transform: [
            { translateY: midY },
            { translateY: lift },
            { translateY: exitUp },
            { translateY: greetUp },
            { scale: greetScale },
          ],
        }}
      >
        <Text
          style={{
            fontFamily: fonts.bold,
            fontSize: 38,
            lineHeight: GREET_H,
            letterSpacing: -1.2,
            color: t.text,
            textAlign: "center",
          }}
        >
          {phrase}
        </Text>
      </Animated.View>

      {/* Search: border grows first, then the icon and text fade in */}
      <Animated.View
        style={{
          position: "absolute",
          top: greetTop + GREET_H + 20,
          left: 0,
          right: 0,
          paddingHorizontal: PAD,
          transform: [
            { translateY: lift },
            { translateY: exitUp },
            { translateY: searchUp },
          ],
        }}
      >
        <View style={{ height: 50 }}>
          <Animated.View
            pointerEvents="none"
            style={{
              ...StyleSheet.absoluteFill,
              borderWidth: 1,
              borderColor: t.text,
              borderRadius: radius.md,
              opacity: frameOpacity,
              transform: [{ scaleX: frameScale }],
            }}
          />
          <Animated.View style={{ flex: 1, opacity: contentOpacity }}>
            <SearchField bare value={q} onChangeText={setQ} onSubmit={submit} />
          </Animated.View>
        </View>
      </Animated.View>

      {/* Area cards (square corners): rise in, and drift up and out when leaving */}
      <View
        pointerEvents={isOpen ? "auto" : "none"}
        style={{
          position: "absolute",
          top: height * 0.3,
          left: 24,
          right: 24,
          gap: 16,
        }}
      >
        {areas.map((a, i) => {
          const p = open.interpolate({
            inputRange: [i * 0.12, i * 0.12 + 0.55],
            outputRange: [0, 1],
            extrapolate: "clamp",
          });
          const out = exit.interpolate({
            inputRange: [i * 0.12, i * 0.12 + 0.6],
            outputRange: [0, 1],
            extrapolate: "clamp",
          });
          return (
            <Animated.View
              key={a.id}
              style={{
                opacity: Animated.multiply(
                  p,
                  out.interpolate({ inputRange: [0, 1], outputRange: [1, 0] }),
                ),
                transform: [
                  {
                    translateY: p.interpolate({
                      inputRange: [0, 1],
                      outputRange: [40, 0],
                    }),
                  },
                  {
                    translateY: out.interpolate({
                      inputRange: [0, 1],
                      outputRange: [0, -30],
                    }),
                  },
                ],
              }}
            >
              <Card
                large
                title={a.name}
                image={a.image}
                style={{ height: height * 0.16, borderRadius: 0 }}
                onPress={() => leave(() => router.push(`/area/${a.id}`))}
              />
            </Animated.View>
          );
        })}
      </View>

      <Animated.View
        pointerEvents={searching ? "none" : "auto"}
        style={{
          position: "absolute",
          bottom: insets.bottom + 28,
          alignSelf: "center",
          opacity: buttonOpacity,
        }}
      >
        <Pressable onPress={toggle} hitSlop={16}>
          <Text
            style={{
              fontFamily: fonts.semibold,
              fontSize: 14,
              letterSpacing: 0.6,
              color: t.text,
            }}
          >
            {isOpen ? "CLOSE AREAS" : "SHOW AREAS"}
          </Text>
        </Pressable>
      </Animated.View>
    </View>
  );
}
