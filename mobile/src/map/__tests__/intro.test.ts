import { INTRO, introPhaseAt } from "../intro";

test("intro timeline phases", () => {
  expect(introPhaseAt(0)).toBe("cover");
  expect(introPhaseAt(300)).toBe("scan");
  expect(introPhaseAt(1700)).toBe("hud");
  expect(introPhaseAt(2500)).toBe("done");
});

test("intro lasts about 2.4 s", () => {
  expect(INTRO.coverHoldMs + INTRO.scanMs + INTRO.hudMs).toBe(2400);
});
