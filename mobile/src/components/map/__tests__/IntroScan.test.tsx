import { act, render, screen } from "@testing-library/react-native";
import { Animated, StyleSheet } from "react-native";
import { IntroScan } from "../IntroScan";

let mockNegProps: Record<string, any> = {};
jest.mock("@maplibre/maplibre-react-native", () => {
  const React = require("react");
  return {
    Map: (p: Record<string, unknown> & { children?: unknown }) => {
      mockNegProps = p;
      return React.createElement("View", { testID: p.testID }, p.children);
    },
    Camera: () => null,
  };
});

const negative = { tilesUrl: "pmtiles://t", isDark: true, center: [124.79, 10.35] as [number, number] };

test("scan band doesn't rely on blending with the map (RN isolates it from the map on Android)", async () => {
  await render(<IntroScan progress={new Animated.Value(0)} onSkip={() => {}} negative={null} />);
  const style = StyleSheet.flatten(screen.getByTestId("intro-band").props.style);
  expect(style.mixBlendMode).toBeUndefined();
});

test("the band is wide (280 px) with a soft many-stop gradient", async () => {
  await render(<IntroScan progress={new Animated.Value(0)} onSkip={() => {}} negative={null} />);
  const band = screen.getByTestId("intro-band");
  expect(StyleSheet.flatten(band.props.style).height).toBe(280);
  expect(band.props.colors.length).toBeGreaterThanOrEqual(7);
});

test("below the line: a negative copy of the map, non-interactive, in a clippable view", async () => {
  await render(<IntroScan progress={new Animated.Value(0)} onSkip={() => {}} negative={negative} />);
  expect(screen.getByTestId("intro-negative-map")).toBeTruthy();
  expect(mockNegProps.androidView).toBe("texture"); // a SurfaceView can't be clipped or moved
  expect(mockNegProps.mapStyle.layers.some((l: { id: string }) => l.id === "roads")).toBe(true);
  expect(screen.getByTestId("intro-negative").props.pointerEvents).toBe("none");
});

test("a cover hides the negative map until it has drawn, then lifts", async () => {
  await render(<IntroScan progress={new Animated.Value(0)} onSkip={() => {}} negative={negative} />);
  expect(screen.getByTestId("intro-cover")).toBeTruthy();
  await act(async () => mockNegProps.onDidFinishRenderingMapFully());
  expect(screen.queryByTestId("intro-cover")).toBeNull();
});

test("without the negative map (not loaded yet), the cover alone sweeps", async () => {
  await render(<IntroScan progress={new Animated.Value(0)} onSkip={() => {}} negative={null} />);
  expect(screen.queryByTestId("intro-negative-map")).toBeNull();
  expect(screen.getByTestId("intro-cover")).toBeTruthy();
});

test("tells the screen when the negative map has drawn (the sweep waits for both maps)", async () => {
  const onDrawn = jest.fn();
  await render(<IntroScan progress={new Animated.Value(0)} onSkip={() => {}} negative={negative} onNegativeDrawn={onDrawn} />);
  expect(onDrawn).not.toHaveBeenCalled();
  await act(async () => mockNegProps.onDidFinishRenderingMapFully());
  expect(onDrawn).toHaveBeenCalledTimes(1);
});
