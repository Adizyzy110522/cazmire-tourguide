// Timeline of the map's opening "neon scan" (about 2.4 s).

export const INTRO = {
  coverHoldMs: 200, // screen covered while the map loads underneath
  scanMs: 1400, // scan line sweeps top → bottom, revealing the map
  neonFadeMs: 800, // neon roads fade back to normal after the sweep
  hudMs: 800, // HUD animates in
} as const;

export type IntroPhase = "cover" | "scan" | "hud" | "done";

export function introPhaseAt(ms: number): IntroPhase {
  if (ms < INTRO.coverHoldMs) return "cover";
  if (ms < INTRO.coverHoldMs + INTRO.scanMs) return "scan";
  if (ms < INTRO.coverHoldMs + INTRO.scanMs + INTRO.hudMs) return "hud";
  return "done";
}
