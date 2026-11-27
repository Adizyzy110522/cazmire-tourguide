import { act, render, renderHook, screen } from "@testing-library/react-native";
import { Animated, Text } from "react-native";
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
  await render(<Compass heading={null} angle={new Animated.Value(0)} />);
  expect(screen.getByText("--°")).toBeTruthy();
});

test("Compass shows heading label", async () => {
  await render(<Compass heading={47} angle={new Animated.Value(47)} />);
  expect(screen.getByText("NE 47°")).toBeTruthy();
});

test("Compass dial turns opposite the heading (N stays on north), unwrapped", async () => {
  await render(<Compass heading={10} angle={new Animated.Value(370)} />);
  expect(screen.getByTestId("compass-dial").props.style.transform).toEqual([{ rotate: "-370deg" }]);
});

test("Compass is outline-only and every part is centred on the ring", async () => {
  await render(<Compass heading={0} angle={new Animated.Value(0)} />);
  const svg = screen.getByTestId("compass-svg");
  const size = svg.props.width;
  type Node = { props?: Record<string, unknown>; children?: (Node | string)[] | null };
  const circles: Node[] = [];
  const walk = (n: Node | Node[] | string | null) => {
    if (!n || typeof n === "string") return;
    if (Array.isArray(n)) return n.forEach(walk);
    if (n.props?.r !== undefined && n.props?.cx !== undefined) circles.push(n);
    (n.children ?? []).forEach(walk);
  };
  walk(screen.toJSON() as Node);
  expect(circles.length).toBeGreaterThan(0);
  for (const c of circles) {
    expect(Number(c.props!.cx)).toBe(size / 2);
    expect(Number(c.props!.cy)).toBe(size / 2);
    expect(JSON.stringify(c.props!.fill ?? null)).not.toMatch(/payload":[1-9]/); // no filled disc
  }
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
