import * as Location from "expo-location";
import { Accelerometer, DeviceMotion, Magnetometer } from "expo-sensors";
import { useEffect, useSyncExternalStore } from "react";
import { Animated } from "react-native";
import { headingFromGravityMag, phoneHeading, unwrapAngle } from "./heading";

// One shared heading for everything on screen (compass dial, map arrow).
//
// Source: the phone's fused rotation sensor (gyroscope + accelerometer +
// magnetometer) at ~60 Hz, turned into the direction of the phone's top edge
// (see phoneHeading). Phones without a gyroscope (DeviceMotion needs one on
// Android): accelerometer + magnetometer, same maths. Last resort:
// expo-location's compass heading.
//
// Output: `angle`, an Animated.Value (smoothed, unwrapped degrees) that the
// dial and arrow turn with at display rate without any React render; and
// `heading` (0–360) as React state for labels, at most 10 times a second.

const SENSOR_INTERVAL_MS = 16;
const GRAVITY_SMOOTHING = 0.8; // low-pass on the accelerometer so hand shake doesn't swing the heading
const SMOOTH_TAU_MS = 60; // time constant of the exponential smoothing
const SETTLED_DEG = 0.1;
const LABEL_EVERY_MS = 100;

type Heading = { heading: number | null };
const NONE: Heading = { heading: null };

const angle = new Animated.Value(0);
let state: Heading = NONE;
let users = 0;
let generation = 0;
let remove: (() => void) | null = null;
let target: number | null = null; // unwrapped
let smoothed: number | null = null; // unwrapped
let lastFrame = 0;
let lastLabelAt = 0;
let frame: ReturnType<typeof requestAnimationFrame> | null = null;
const listeners = new Set<() => void>();

const norm = (deg: number) => ((deg % 360) + 360) % 360;

function emit(next: Heading) {
  state = next;
  listeners.forEach((l) => l());
}

function label(force: boolean) {
  if (smoothed === null) return;
  const now = Date.now();
  if (!force && now - lastLabelAt < LABEL_EVERY_MS) return;
  lastLabelAt = now;
  emit({ heading: norm(smoothed) });
}

function step() {
  frame = null;
  if (target === null || smoothed === null) return;
  const now = Date.now();
  const dt = Math.min(100, Math.max(1, now - lastFrame));
  lastFrame = now;
  smoothed += (target - smoothed) * (1 - Math.exp(-dt / SMOOTH_TAU_MS));
  const settled = Math.abs(target - smoothed) < SETTLED_DEG;
  if (settled) smoothed = target;
  angle.setValue(smoothed);
  label(settled);
  if (!settled) frame = requestAnimationFrame(step);
}

function onReading(deg: number) {
  if (smoothed === null) {
    // first reading: show at once
    smoothed = target = deg;
    angle.setValue(deg);
    label(true);
    return;
  }
  target = unwrapAngle(target ?? smoothed, deg);
  if (frame === null) {
    lastFrame = Date.now();
    frame = requestAnimationFrame(step);
  }
}

async function start() {
  const gen = ++generation;
  const live = () => gen === generation && users > 0;
  try {
    if (await DeviceMotion.isAvailableAsync()) {
      if (!live()) return;
      DeviceMotion.setUpdateInterval(SENSOR_INTERVAL_MS);
      const sub = DeviceMotion.addListener((m) => {
        if (gen !== generation || !m.rotation) return;
        const deg = phoneHeading(m.rotation.alpha, m.rotation.beta, m.rotation.gamma);
        if (deg !== null) onReading(deg);
      });
      remove = () => sub.remove();
      return;
    }
    if ((await Accelerometer.isAvailableAsync()) && (await Magnetometer.isAvailableAsync())) {
      if (!live()) return;
      let acc: [number, number, number] | null = null;
      let mag: [number, number, number] | null = null;
      const update = () => {
        if (gen !== generation || !acc || !mag) return;
        const deg = headingFromGravityMag(acc, mag);
        if (deg !== null) onReading(deg);
      };
      Accelerometer.setUpdateInterval(SENSOR_INTERVAL_MS);
      Magnetometer.setUpdateInterval(SENSOR_INTERVAL_MS);
      const a = Accelerometer.addListener(({ x, y, z }) => {
        const k = GRAVITY_SMOOTHING;
        acc = acc ? [acc[0] * k + x * (1 - k), acc[1] * k + y * (1 - k), acc[2] * k + z * (1 - k)] : [x, y, z];
        update();
      });
      const m = Magnetometer.addListener(({ x, y, z }) => {
        mag = [x, y, z];
        update();
      });
      remove = () => {
        a.remove();
        m.remove();
      };
      return;
    }
  } catch {
    // fall through to the compass
  }
  if (!live()) return;
  Location.watchHeadingAsync((h) => {
    if (gen !== generation) return;
    const raw = h.trueHeading >= 0 ? h.trueHeading : h.magHeading;
    if (raw >= 0) onReading(raw);
  })
    .then((s) => {
      if (!live()) s.remove();
      else remove = () => s.remove();
    })
    .catch(() => {}); // no sensor: heading stays null
}

function stop() {
  generation++;
  remove?.();
  remove = null;
  if (frame !== null) cancelAnimationFrame(frame);
  frame = null;
  target = smoothed = null;
  emit(NONE);
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

/** Shared heading (degrees from north, null without a sensor) and its animated angle. Works offline. */
export function useHeading(active: boolean): Heading & { angle: Animated.Value } {
  useEffect(() => {
    if (!active) return;
    if (++users === 1) start();
    return () => {
      if (--users === 0) stop();
    };
  }, [active]);
  const s = useSyncExternalStore(subscribe, () => (active ? state : NONE));
  return { ...s, angle };
}
