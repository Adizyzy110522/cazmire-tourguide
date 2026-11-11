import { useEffect, useRef, useState } from "react";
import {
  Animated,
  Pressable,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import { Image, ImageSource } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { Feather } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { fonts, motion, useTheme } from "../src/theme/brand";
import { Card, SearchField } from "../src/components/ui";
import { areas } from "../src/data/mock";

// Later these come from the admin panel. Add as many as you like.
const phrases = [
  "Asa ta ron bai?",
  "WTG Migo?",
  "Adto ta's kuan ta!",
  "Asa may nindot ron?",
];
const pickOther = (cur: string) => {
  const o = phrases.filter((p) => p !== cur);
  return o[Math.floor(Math.random() * o.length)];
};

// Put your beach photo in assets/home-bg.jpg and use: require('../assets/home-bg.jpg')
const background: ImageSource | null = null;

export default function Home() {
  const t = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const [phrase, setPhrase] = useState(phrases[0]);
  const [isOpen, setIsOpen] = useState(false);
  const fade = useRef(new Animated.Value(1)).current;
  const open = useRef(new Animated.Value(0)).current;

  // Greeting fades out, swaps, fades back in
  useEffect(() => {
    const id = setInterval(() => {
      Animated.timing(fade, {
        toValue: 0,
        duration: 500,
        useNativeDriver: true,
      }).start(() => {
        setPhrase(pickOther);
        Animated.timing(fade, {
          toValue: 1,
          duration: 700,
          useNativeDriver: true,
        }).start();
      });
    }, 5000);
    return () => clearInterval(id);
  }, [fade]);

  const toggle = () => {
    Animated.timing(open, {
      toValue: isOpen ? 0 : 1,
      duration: 650,
      easing: motion.ease,
      useNativeDriver: true,
    }).start();
    setIsOpen(!isOpen);
  };

  const lift = open.interpolate({
    inputRange: [0, 1],
    outputRange: [0, -height * 0.23],
  });

  return (
    <View style={{ flex: 1, backgroundColor: t.background }}>
      {background && (
        <>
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
        </>
      )}

      <Pressable
        onPress={() => router.push("/settings")}
        hitSlop={12}
        style={{ position: "absolute", top: insets.top + 16, right: 24 }}
      >
        <Feather name="settings" size={26} color={t.text} />
      </Pressable>

      {/* Greeting + search, lifts up when areas open */}
      <Animated.View
        style={{
          position: "absolute",
          top: height * 0.34,
          left: 0,
          right: 0,
          paddingHorizontal: 40,
          alignItems: "center",
          transform: [{ translateY: lift }],
        }}
      >
        <Animated.Text
          style={{
            opacity: fade,
            fontFamily: fonts.bold,
            fontSize: 38,
            letterSpacing: -1.2,
            color: t.text,
            textAlign: "center",
            marginBottom: 20,
          }}
        >
          {phrase}
        </Animated.Text>
        <SearchField style={{ width: "100%" }} />
      </Animated.View>

      {/* Area cards stagger in */}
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
          return (
            <Animated.View
              key={a.id}
              style={{
                opacity: p,
                transform: [
                  {
                    translateY: p.interpolate({
                      inputRange: [0, 1],
                      outputRange: [40, 0],
                    }),
                  },
                ],
              }}
            >
              <Card
                large
                title={a.name}
                image={a.image}
                style={{ height: height * 0.16 }}
                onPress={() => router.push(`/area/${a.id}`)}
              />
            </Animated.View>
          );
        })}
      </View>

      <Pressable
        onPress={toggle}
        hitSlop={16}
        style={{
          position: "absolute",
          bottom: insets.bottom + 28,
          alignSelf: "center",
        }}
      >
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
    </View>
  );
}
