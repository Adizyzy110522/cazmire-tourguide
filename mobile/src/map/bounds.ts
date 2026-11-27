import type { LngLatBounds } from "@maplibre/maplibre-react-native";

/** Region 8 (Eastern Visayas): Leyte, Southern Leyte, Biliran and the Samar provinces. */
export const REGION_BOUNDS: LngLatBounds = [124.0, 9.9, 126.1, 12.65];
/** The area covered by the bundled offline map, road graph and town boundaries. */
export const OFFLINE_BOUNDS: LngLatBounds = REGION_BOUNDS;
export const MIN_ZOOM = 7;
export const MAX_ZOOM = 18;
