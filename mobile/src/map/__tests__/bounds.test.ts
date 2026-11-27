import { OFFLINE_BOUNDS, REGION_BOUNDS } from "../bounds";

test("offline area covers all of Region 8 (Eastern Visayas)", () => {
  expect(REGION_BOUNDS).toEqual([124.0, 9.9, 126.1, 12.65]);
  expect(OFFLINE_BOUNDS).toEqual(REGION_BOUNDS);
});
