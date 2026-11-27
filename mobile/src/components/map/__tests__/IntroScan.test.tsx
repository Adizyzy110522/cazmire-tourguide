import { render, screen } from "@testing-library/react-native";
import { Animated, StyleSheet } from "react-native";
import { IntroScan } from "../IntroScan";

test("scan band doesn't rely on blending with the map (RN isolates it from the map on Android)", async () => {
  await render(<IntroScan progress={new Animated.Value(0)} onSkip={() => {}} />);
  const style = StyleSheet.flatten(screen.getByTestId("intro-band").props.style);
  expect(style.mixBlendMode).toBeUndefined();
});
