import { hereText, whereAmI, type Town } from "../whereAmI";

// A square town (0..1) with a square hole (0.4..0.6), and a neighbour to the east.
const ring = (x0: number, y0: number, x1: number, y1: number) => [x0, y0, x1, y0, x1, y1, x0, y1, x0, y0];
const towns: Town[] = [
  { n: "Hilongos", p: "Leyte", b: [0, 0, 1, 1], r: [[ring(0, 0, 1, 1), ring(0.4, 0.4, 0.6, 0.6)]] },
  { n: "Bato", p: "Leyte", b: [1, 0, 2, 1], r: [[ring(1, 0, 2, 1)]] },
  { n: "Tacloban City", p: "", b: [5, 5, 6, 6], r: [[ring(5, 5, 6, 6)]] },
];

test("a point inside a town gives that town and its province", () => {
  expect(whereAmI([0.2, 0.2], towns)).toEqual({ town: "Hilongos", province: "Leyte" });
  expect(whereAmI([1.5, 0.5], towns)).toEqual({ town: "Bato", province: "Leyte" });
});

test("a point in a hole, or outside every town, gives null", () => {
  expect(whereAmI([0.5, 0.5], towns)).toBeNull();
  expect(whereAmI([3, 3], towns)).toBeNull();
});

test("a town made of several islands matches any of them", () => {
  const isles: Town[] = [{ n: "Islas", p: "Biliran", b: [0, 0, 3, 1], r: [[ring(0, 0, 1, 1)], [ring(2, 0, 3, 1)]] }];
  expect(whereAmI([2.5, 0.5], isles)?.town).toBe("Islas");
});

test("HUD copy", () => {
  expect(hereText({ town: "Hilongos", province: "Leyte" })).toBe("You are in Hilongos, Leyte");
  expect(hereText({ town: "Tacloban City", province: "" })).toBe("You are in Tacloban City");
  expect(hereText(null)).toBe("You are outside Region 8");
});

test("the bundled Region 8 towns place real spots correctly", () => {
  expect(whereAmI([124.7488, 10.3735])).toEqual({ town: "Hilongos", province: "Leyte" });
  expect(whereAmI([125.0, 11.244])?.town).toMatch(/Tacloban/);
  expect(whereAmI([124.6, 12.5])?.province).toBe("Northern Samar");
  expect(whereAmI([120.98, 14.6])).toBeNull(); // Manila
});
