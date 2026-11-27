import * as Location from "expo-location";
import { useEffect, useSyncExternalStore } from "react";
import { smoothHeading } from "./heading";

// One shared compass reading for everything on screen (compass dial, map
// arrow), so heading updates re-render only those components, and a single
// sensor subscription serves them all.

type Heading = { heading: number | null; accuracy: number | null };
const NONE: Heading = { heading: null, accuracy: null };

const TICK_MS = 66; // ~15 updates a second
const SETTLED_DEG = 1;

let state: Heading = NONE;
let users = 0;
let generation = 0;
let sub: Location.LocationSubscription | null = null;
let target: number | null = null;
let accuracy: number | null = null;
let ticker: ReturnType<typeof setInterval> | null = null;
const listeners = new Set<() => void>();

const emit = (next: Heading) => {
  state = next;
  listeners.forEach((l) => l());
};

const angleGap = (a: number, b: number) => Math.abs(((((b - a) % 360) + 540) % 360) - 180);

function stopTicker() {
  if (ticker) clearInterval(ticker);
  ticker = null;
}

/** Ease toward the latest sensor value until settled; the sensor only reports changes > ~2°. */
function tick() {
  if (target === null) return stopTicker();
  const prev = state.heading;
  let next = smoothHeading(prev, target);
  if (angleGap(next, target) < SETTLED_DEG) {
    next = target;
    stopTicker();
  }
  emit({ heading: next, accuracy });
}

function start() {
  const gen = ++generation;
  Location.watchHeadingAsync((h) => {
    if (gen !== generation) return;
    const raw = h.trueHeading >= 0 ? h.trueHeading : h.magHeading;
    if (!(raw >= 0)) return;
    target = raw;
    accuracy = h.accuracy ?? null;
    if (state.heading === null) emit({ heading: raw, accuracy }); // first reading: show at once
    else if (!ticker) ticker = setInterval(tick, TICK_MS);
  })
    .then((s) => {
      if (gen !== generation || users === 0) s.remove();
      else sub = s;
    })
    .catch(() => {}); // no sensor: heading stays null
}

function stop() {
  generation++;
  sub?.remove();
  sub = null;
  stopTicker();
  target = null;
  accuracy = null;
  emit(NONE);
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

/** Smoothed compass heading (degrees from north); null without a heading sensor. Works offline. */
export function useHeading(active: boolean): Heading {
  useEffect(() => {
    if (!active) return;
    if (++users === 1) start();
    return () => {
      if (--users === 0) stop();
    };
  }, [active]);
  return useSyncExternalStore(subscribe, () => (active ? state : NONE));
}
