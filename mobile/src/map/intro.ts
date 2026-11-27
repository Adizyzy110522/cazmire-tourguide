// Timeline of the map's opening "negative reveal" scan.

export const INTRO = {
  readyCapMs: 1500, // longest wait for the map to load before the sweep starts anyway
  scanMs: 1600, // scan band glides top → bottom, revealing the real map over its negative
  neonFadeMs: 800, // neon roads fade back to normal after the sweep
  hudMs: 700, // HUD animates in
} as const;

export type IntroPhase = "cover" | "scan" | "hud" | "done";
