import { act, render, renderHook, screen } from "@testing-library/react-native";
import { Text } from "react-native";
import { Compass } from "../Compass";
import { GpsChip } from "../GpsChip";
import { InfoCard } from "../InfoCard";
import { useNow } from "../useNow";

test("GpsChip shows status copy", async () => {
  await render(<GpsChip status="unstable" quality="unstable" />);
  expect(screen.getByText("GPS · UNSTABLE")).toBeTruthy();
});

test("GpsChip failed copy", async () => {
  await render(<GpsChip status="failed" quality="low" />);
  expect(screen.getByText("GPS · FAILED TO LOCATE")).toBeTruthy();
});

test("Compass without heading shows --°", async () => {
  await render(<Compass heading={null} accuracy={null} />);
  expect(screen.getByText("--°")).toBeTruthy();
});

test("Compass low accuracy shows Calibrate", async () => {
  await render(<Compass heading={47} accuracy={0} />);
  expect(screen.getByText("Calibrate")).toBeTruthy();
});

test("Compass shows heading label", async () => {
  await render(<Compass heading={47} accuracy={3} />);
  expect(screen.getByText("NE 47°")).toBeTruthy();
});

test("InfoCard shows title, line and actions", async () => {
  await render(<InfoCard title="Test Falls" line="3.1 km by road" actions={<Text>Act</Text>} />);
  expect(screen.getByText("Test Falls")).toBeTruthy();
  expect(screen.getByText("3.1 km by road")).toBeTruthy();
  expect(screen.getByText("Act")).toBeTruthy();
});

describe("useNow", () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  test("ticks while active", async () => {
    const { result } = await renderHook(() => useNow(true, 1000));
    const first = result.current;
    await act(async () => {
      jest.advanceTimersByTime(2000);
    });
    expect(result.current).toBeGreaterThan(first);
  });

  test("no interval while inactive", async () => {
    const spy = jest.spyOn(globalThis, "setInterval");
    await renderHook(() => useNow(false, 1000));
    expect(spy).not.toHaveBeenCalled();
    spy.mockRestore();
  });
});
