import { useEffect } from "react";
import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useFonts } from "expo-font";
import * as SplashScreen from "expo-splash-screen";
import {
  PlusJakartaSans_400Regular,
  PlusJakartaSans_500Medium,
  PlusJakartaSans_600SemiBold,
  PlusJakartaSans_700Bold,
} from "@expo-google-fonts/plus-jakarta-sans";
import { LeagueGothic_400Regular } from "@expo-google-fonts/league-gothic";
import { NotoSansJP_300Light } from "@expo-google-fonts/noto-sans-jp";
import { NotoSerifJP_400Regular } from "@expo-google-fonts/noto-serif-jp";
import { ThemeProvider, useTheme, useThemeMode } from "../src/theme/brand";

SplashScreen.preventAutoHideAsync();

function Shell() {
  const t = useTheme();
  const { isDark } = useThemeMode();
  return (
    <>
      <StatusBar style={isDark ? "light" : "dark"} />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: t.background },
        }}
      />
    </>
  );
}

export default function RootLayout() {
  const [loaded, error] = useFonts({
    PlusJakartaSans_400Regular,
    PlusJakartaSans_500Medium,
    PlusJakartaSans_600SemiBold,
    PlusJakartaSans_700Bold,
    LeagueGothic_400Regular,
    NotoSansJP_300Light,
    NotoSerifJP_400Regular,
  });

  useEffect(() => {
    if (error) console.warn("Font loading failed:", error);
    if (loaded || error) SplashScreen.hideAsync();
  }, [loaded, error]);

  if (!loaded && !error) return null;

  return (
    <ThemeProvider>
      <Shell />
    </ThemeProvider>
  );
}
