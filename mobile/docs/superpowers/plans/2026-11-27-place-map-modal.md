# Place Map Modal Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the Google Maps link on a place's Location section with an in-app, palette-styled, offline map modal showing the user's GPS position, the place, a straight line between them, distance and direction, plus an online-only Esri satellite toggle.

**Architecture:** MapLibre (`@maplibre/maplibre-react-native`) renders a style generated in TypeScript from the theme. The styled basemap reads a bundled OpenStreetMap vector tile file (PMTiles; MBTiles as fallback) covering the app's Leyte areas. Pure helpers (`geo.ts`, `route.ts`, `style.ts`) hold the logic and are unit-tested. A `useUserLocation` hook wraps `expo-location`, and `PlaceMapModal` composes them. `getRoute()` is the seam where road routing slots in later.

**Tech Stack:** Expo SDK 58 (development build), expo-router, TypeScript strict, `@maplibre/maplibre-react-native`, `expo-location`, `expo-network`, `expo-asset`, jest + `jest-expo`.

**Spec:** `docs/superpowers/specs/2026-11-27-place-map-modal-design.md`

## Global Constraints

- Read https://docs.expo.dev/versions/v58.0.0/ for every Expo package you touch (AGENTS.md). Install Expo packages with `npx expo install`.
- Zero recurring cost: no API keys with billing, no paid map services.
- Styled map must render with no internet inside bbox `124.65,10.15,124.95,10.55` (minLng,minLat,maxLng,maxLat).
- Offline tile file target ≤ 30 MB; max zoom 15 (drop to 14 if over).
- Satellite tile URL, exactly: `https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}`. Stream only; never pre-download or cache it as offline.
- Attribution always visible: `© OpenStreetMap contributors`. While satellite is on, add: `Powered by Esri` and `Source: Esri, Maxar, Earthstar Geographics, and the GIS User Community`.
- Location: foreground permission only, requested when the modal opens, never at app start. Watching stops when the modal closes.
- Colors only from `src/theme/brand.ts` (`palette`, `lightTheme`, `darkTheme`). Place pin and line use `palette.carmine`. Text uses Plus Jakarta Sans via `fonts` and the `type` scale.
- Distance copy: round to nearest 10 m; if that is under 1000 → `"850 m"`, otherwise `"2.4 km"` (one decimal).
- Direction copy: `"head <point> <arrow>"` using 8 points `north, northeast, east, southeast, south, southwest, west, northwest` with arrows `↑ ↗ → ↘ ↓ ↙ ← ↖`.
- The app now requires a development build; Expo Go is no longer supported for testing.

## Review Focus

1. **Location permission denied or location services off.** Place pin and card still show; card says `Turn on location to see how far you are` with a `Try again` button. Pinned in Task 4 (`denied` test) and Task 5 manual check.
2. **No GPS fix yet (slow first fix offline).** Card shows `Finding your location…`; the map is never blocked. Pinned in Task 4 (`initial status` test).
3. **User is at the place (distance under 30 m).** Card shows `You're here` instead of a meaningless direction. Pinned in Task 2 (`describeLeg` test).
4. **Satellite toggled with no internet.** The styled map stays, and a notice `Satellite needs internet` shows. Pinned in Task 5 manual check, plus Task 3 test that `mode: "map"` contains no Esri source.
5. **Opening and closing the modal repeatedly.** No leaked location watchers. Pinned in Task 4 (`unmount removes subscription` test).

---

### Task 1: Spike — development build loads a bundled Leyte tile file offline

The risk gate from the spec. Nothing else starts until this passes. Throwaway screen; the setup (packages, plugin, tile asset, metro config) stays.

**Files:**
- Modify: `package.json`, `app.json` (plugins), 
- Create: `metro.config.js` (add `pmtiles` and `mbtiles` to `resolver.assetExts`)
- Create: `assets/map/leyte.pmtiles` (generated)
- Create: `src/map/tiles.ts`
- Create (temporary, delete at end of task): `app/map-spike.tsx`

**Interfaces:**
- Produces: `getOfflineTilesUrl(): Promise<string>` in `src/map/tiles.ts`. Resolves to the source URL MapLibre accepts for the bundled file (e.g. `pmtiles://file:///…/leyte.pmtiles`). Uses `Asset.fromModule(require("../../assets/map/leyte.pmtiles")).downloadAsync()` and its `localUri`; caches the result in a module variable.
- Produces: `TILE_FORMAT: "pmtiles" | "mbtiles"` constant in the same file, recording which format worked.

- [ ] **Step 1: Install packages.** `npx expo install @maplibre/maplibre-react-native expo-location expo-network expo-asset`. Add `"@maplibre/maplibre-react-native"` and `"expo-location"` (with `locationWhenInUsePermission: "E-Laag uses your location to show how far you are from a place."`) to `app.json` plugins.
- [ ] **Step 2: Generate the tile file.** Install the `pmtiles` CLI (github.com/protomaps/go-pmtiles releases), then:
  `pmtiles extract https://build.protomaps.com/<latest-date>.pmtiles assets/map/leyte.pmtiles --bbox=124.65,10.15,124.95,10.55 --maxzoom=15`
  Expected: file exists and is ≤ 30 MB (`ls -la assets/map`). If over, rerun with `--maxzoom=14`.
- [ ] **Step 3: Build `src/map/tiles.ts` and `app/map-spike.tsx`.** The spike renders a full-screen `MapView` with a minimal inline style: one `vector` source `{ url: await getOfflineTilesUrl() }` (Protomaps basemap layer names: `earth`, `water`, `roads`) and three layers (background, water fill, roads line), centered on `[124.79, 10.35]` zoom 12.
- [ ] **Step 4: Build and run.** `npx expo run:android` on a device or emulator. Expected: builds; navigate to `/map-spike`; land, water and roads render.
- [ ] **Step 5: Verify offline.** Uninstall the app, reinstall, turn on airplane mode *before* first launch, open `/map-spike`. Expected: same map renders. If it fails with PMTiles, convert (`pmtiles convert` is not available for this direction; use `tile-join` from tippecanoe or Planetiler `--output=leyte.mbtiles`), switch to `mbtiles://` and set `TILE_FORMAT = "mbtiles"`. If both fail, stop and report to the user (spec fallback: offline packs from a free host).
- [ ] **Step 6: Delete `app/map-spike.tsx`; commit.**
```bash
git add package.json package-lock.json app.json metro.config.js assets/map src/map/tiles.ts docs/superpowers
git commit -m "feat(map): add MapLibre dev build and bundled offline Leyte tiles"
```

---

### Task 2: Geo helpers and route seam (with test setup)

**Files:**
- Modify: `package.json` (devDeps `jest`, `jest-expo`, `@types/jest`; script `"test": "jest"`; `"jest": { "preset": "jest-expo" }`)
- Create: `src/map/geo.ts`, `src/map/route.ts`
- Test: `src/map/__tests__/geo.test.ts`, `src/map/__tests__/route.test.ts`

**Interfaces:**
- Produces in `geo.ts`:
  - `type LngLat = [lng: number, lat: number]`
  - `distanceMeters(a: LngLat, b: LngLat): number` (haversine, Earth radius 6371008.8 m)
  - `bearingDegrees(a: LngLat, b: LngLat): number` (initial bearing, normalized to [0, 360))
  - `compassPoint(deg: number): { name: string; arrow: string }` (8 points, 45° sectors centered on north)
  - `formatDistance(m: number): string`
  - `describeLeg(from: LngLat, to: LngLat): { distanceText: string; directionText: string | null }`; `directionText` is `null` and `distanceText` is `"You're here"` when under 30 m.
- Produces in `route.ts`:
  - `type Route = { coordinates: LngLat[]; distanceM: number; steps?: { text: string; distanceM: number }[] }`
  - `getRoute(from: LngLat, to: LngLat): Route` (today: `[from, to]`, haversine distance, no steps)

- [ ] **Step 1: Install test tooling.** `npx expo install jest-expo jest @types/jest -- --save-dev`; add script and preset.
- [ ] **Step 2: Write failing tests.**
```ts
// geo.test.ts
const hilongos: LngLat = [124.7495, 10.3733];
const bato: LngLat = [124.7908, 10.3283];
test("distanceMeters Hilongos→Bato ≈ 6.7 km", () => {
  expect(distanceMeters(hilongos, bato)).toBeGreaterThan(6500);
  expect(distanceMeters(hilongos, bato)).toBeLessThan(6900);
});
test("bearing due north is 0, due east is 90", () => {
  expect(bearingDegrees([124.8, 10.3], [124.8, 10.4])).toBeCloseTo(0, 1);
  expect(bearingDegrees([124.8, 10.3], [124.9, 10.3])).toBeCloseTo(90, 0);
});
test("compassPoint sectors", () => {
  expect(compassPoint(0)).toEqual({ name: "north", arrow: "↑" });
  expect(compassPoint(22)).toEqual({ name: "north", arrow: "↑" });
  expect(compassPoint(23)).toEqual({ name: "northeast", arrow: "↗" });
  expect(compassPoint(350)).toEqual({ name: "north", arrow: "↑" });
  expect(compassPoint(225)).toEqual({ name: "southwest", arrow: "↙" });
});
test("formatDistance", () => {
  expect(formatDistance(846)).toBe("850 m");
  expect(formatDistance(997)).toBe("1.0 km"); // rounds to 1000 m → switches to km
  expect(formatDistance(2440)).toBe("2.4 km");
});
test("describeLeg far", () => {
  expect(describeLeg(hilongos, bato).directionText).toBe("head southeast ↘");
});
test("describeLeg under 30 m says You're here", () => {
  expect(describeLeg([124.8, 10.3], [124.8001, 10.3001])).toEqual({ distanceText: "You're here", directionText: null });
});
// route.test.ts
test("getRoute returns straight two-point line", () => {
  const r = getRoute([124.8, 10.3], [124.8, 10.4]);
  expect(r.coordinates).toEqual([[124.8, 10.3], [124.8, 10.4]]);
  expect(r.distanceM).toBeCloseTo(11120, -2);
  expect(r.steps).toBeUndefined();
});
```
- [ ] **Step 3: Run tests.** `npm test`. Expected: FAIL (modules not found).
- [ ] **Step 4: Implement `geo.ts` and `route.ts`** per the Interfaces block.
- [ ] **Step 5: Run tests.** `npm test`. Expected: all PASS.
- [ ] **Step 6: Commit.** `git add package.json package-lock.json src/map && git commit -m "feat(map): add geo helpers and route seam"`

---

### Task 3: Theme-driven map style

**Files:**
- Create: `src/map/style.ts`
- Test: `src/map/__tests__/style.test.ts`

**Interfaces:**
- Consumes: `Theme`, `palette` from `src/theme/brand.ts`; tiles URL string from `getOfflineTilesUrl()` (Task 1).
- Produces: `buildMapStyle(opts: { theme: Theme; isDark: boolean; mode: "map" | "satellite"; tilesUrl: string }): StyleSpecification` (type from `@maplibre/maplibre-react-native` or `@maplibre/maplibre-gl-style-spec`, whichever the installed version exports).
- Produces: `ESRI_TILE_URL`, `OSM_ATTRIBUTION`, `ESRI_ATTRIBUTION` string constants (values from Global Constraints).

Style content: `background` = `theme.background`; water fill a muted blue-grey mixed toward the background (light `#D9DEE2`, dark `#2A3036`); roads in `palette.charcoal` (light) / `rgba(246,244,241,0.35)` (dark), major roads wider; place/town labels in `theme.textSecondary`, using a glyph-free approach if no glyph server is available offline (see note). In `satellite` mode: add raster source `esri` (`tiles: [ESRI_TILE_URL]`, `tileSize: 256`, `maxzoom: 19`) and a raster layer above the background, then road and label layers on top at reduced opacity.

Note: MapLibre needs glyphs (font PBFs) to draw text labels. Bundling a glyph set is out of scope. Omit symbol/label layers from the style; the place name appears in the pin label and card instead. Record this as a builder call in the commit message.

- [ ] **Step 1: Write failing tests.**
```ts
test("map mode uses theme background and no esri source", () => {
  const s = buildMapStyle({ theme: lightTheme, isDark: false, mode: "map", tilesUrl: "pmtiles://x" });
  expect(s.layers.find(l => l.type === "background")?.paint?.["background-color"]).toBe(lightTheme.background);
  expect(Object.keys(s.sources)).not.toContain("esri");
});
test("dark theme background", () => {
  const s = buildMapStyle({ theme: darkTheme, isDark: true, mode: "map", tilesUrl: "pmtiles://x" });
  expect(s.layers[0].paint?.["background-color"]).toBe(darkTheme.background);
});
test("satellite mode adds esri raster with exact url", () => {
  const s = buildMapStyle({ theme: lightTheme, isDark: false, mode: "satellite", tilesUrl: "pmtiles://x" });
  expect(s.sources.esri).toMatchObject({ type: "raster", tiles: [ESRI_TILE_URL] });
});
test("offline vector source uses given url", () => {
  const s = buildMapStyle({ theme: lightTheme, isDark: false, mode: "map", tilesUrl: "pmtiles://abc" });
  expect(Object.values(s.sources)).toContainEqual(expect.objectContaining({ type: "vector", url: "pmtiles://abc" }));
});
```
- [ ] **Step 2: Run.** `npm test -- style`. Expected: FAIL.
- [ ] **Step 3: Implement `buildMapStyle`.**
- [ ] **Step 4: Run.** `npm test`. Expected: all PASS.
- [ ] **Step 5: Commit.** `git commit -am "feat(map): theme-driven MapLibre style with Esri satellite mode"` (add new files first).

---

### Task 4: `useUserLocation` hook

**Files:**
- Create: `src/map/useUserLocation.ts`
- Test: `src/map/__tests__/useUserLocation.test.tsx` (devDep `@testing-library/react-native`)

**Interfaces:**
- Consumes: `LngLat` from `geo.ts`.
- Produces: `useUserLocation(active: boolean): { status: "idle" | "locating" | "ready" | "denied"; position: LngLat | null; accuracyM: number | null; retry: () => void }`
  - `active=false`: `idle`, no permission request, no watcher.
  - `active=true`: requests foreground permission (`Location.requestForegroundPermissionsAsync`); denied or `Location.hasServicesEnabledAsync()` false → `denied`; granted → `locating` until first update from `Location.watchPositionAsync({ accuracy: Location.Accuracy.High, distanceInterval: 5 })`, then `ready`.
  - Going inactive or unmounting calls the subscription's `remove()`.
  - `retry()` re-runs the permission flow from `denied`.

- [ ] **Step 1: Write failing tests** with `jest.mock("expo-location")`:
  - `initial status`: active, permission granted, watcher not yet fired → `status === "locating"`, `position === null`.
  - `ready`: watcher fires `{ coords: { longitude: 124.8, latitude: 10.3, accuracy: 12 } }` → `ready`, `position` `[124.8, 10.3]`, `accuracyM` `12`.
  - `denied`: permission `{ status: "denied" }` → `denied`, `watchPositionAsync` not called.
  - `inactive does nothing`: `active=false` → `idle`, `requestForegroundPermissionsAsync` not called.
  - `unmount removes subscription`: mount active, fire watcher, unmount → mocked `remove` called once.
- [ ] **Step 2: Run.** `npm test -- useUserLocation`. Expected: FAIL.
- [ ] **Step 3: Implement the hook.** Guard against setting state after unmount (a cancelled flag in the effect).
- [ ] **Step 4: Run.** `npm test`. Expected: all PASS.
- [ ] **Step 5: Commit.** `git add src/map package.json package-lock.json && git commit -m "feat(map): add useUserLocation hook"`

---

### Task 5: `PlaceMapModal` and wiring into the place page

**Files:**
- Create: `src/components/PlaceMapModal.tsx`
- Modify: `app/place/[id].tsx:334-361` (Location `Pressable`)

**Interfaces:**
- Consumes: `getOfflineTilesUrl` (T1), `getRoute`, `describeLeg`, `LngLat` (T2), `buildMapStyle`, attribution constants (T3), `useUserLocation` (T4), `useTheme`, `palette`, `fonts`, `type`, `motion` from `src/theme/brand.ts`, `useNetworkState` from `expo-network`.
- Produces: `PlaceMapModal(props: { visible: boolean; onClose: () => void; place: { name: string; location: { lat: number; lng: number } } }): JSX.Element`

Behavior (from spec, Modal section):
- RN `Modal`, `animationType="slide"`, `onRequestClose={onClose}` (Android back). Follow `ContactModal` in `app/report.tsx` for structure.
- Top bar: close `Feather x` (left), segmented `Map | Satellite` (right).
- Map: `buildMapStyle` result; place pin (carmine) labeled with `place.name`; user dot with accuracy circle when `ready`; dashed carmine line from `getRoute(user, place).coordinates` (`line-dasharray: [2, 2]`, width 3).
- Camera: on open, center place at zoom 15. On the first `ready` position, fit bounds of both points, padding 60, once. A `Recenter` button repeats the fit (or centers the place if no position).
- Bottom card (`theme.surface`): `place.name`; then by status: `locating` → `Finding your location…`; `denied` → `Turn on location to see how far you are` + `Try again` (calls `retry`); `ready` → `{distanceText} · {directionText}` (or just `You're here`).
- Satellite with `isInternetReachable === false`: keep `map` style and show `Satellite needs internet` above the card for 3 s.
- Attribution text bottom-right of the map: OSM always; Esri lines added in satellite mode.
- Theme changes while open rebuild the style.
- Place page: the coordinates `Pressable` sets `mapOpen` state; icon `Feather "map"` instead of `arrow-up-right`; render `<PlaceMapModal visible={mapOpen} onClose={() => setMapOpen(false)} place={place} />`. Remove `openUrl` if it has no remaining callers.

- [ ] **Step 1: Implement `PlaceMapModal` and the wiring.**
- [ ] **Step 2: Type-check and tests.** `npx tsc --noEmit` → no errors; `npm test` → all PASS.
- [ ] **Step 3: Manual check on device** (`npx expo run:android`), each must hold:
  1. Online, permission allowed: map in app colors; both pins; dashed line; card shows distance and direction; moving updates them.
  2. Airplane mode on: styled map still renders; GPS still produces a position (may take a minute outdoors); Satellite shows `Satellite needs internet` and the map stays.
  3. Online, Satellite: Esri imagery shows with Esri attribution; toggling back restores the styled map.
  4. Permission denied: place pin and `Turn on location…` + `Try again`; granting in settings then `Try again` works.
  5. Toggle phone dark mode with the modal open: map colors switch.
  6. Open/close the modal 5 times: no lag; location indicator in the status bar disappears after closing.
  7. Android back closes the modal, not the place page.
- [ ] **Step 4: Commit.** `git add src/components/PlaceMapModal.tsx "app/place/[id].tsx" && git commit -m "feat(map): in-app offline place map modal replaces Google Maps link"`
