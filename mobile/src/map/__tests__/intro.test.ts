import { INTRO } from "../intro";

test("intro timeline: waits up to 1.5 s for the map, then about 2.3 s of scan + HUD", () => {
  expect(INTRO).toEqual({ readyCapMs: 1500, scanMs: 1600, neonFadeMs: 800, hudMs: 700 });
  expect(INTRO.scanMs + INTRO.hudMs).toBeLessThanOrEqual(2400);
});
