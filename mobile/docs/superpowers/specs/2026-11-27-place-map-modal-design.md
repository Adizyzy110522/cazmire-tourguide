# Place Map Modal — Design

Date: 2026-11-27
Status: Draft, awaiting approval

## Intent

On a place's Details tab, tapping the Location coordinates currently opens Google Maps in another app (`app/place/[id].tsx`, the `location` section). Replace that with E-Laag's own map, opened as a modal inside the app, styled in the Cazmire palette, showing **where the user is** and **where the place is**, with a satellite option.

**Why:** E-Laag is sold as an *offline tour guide*. Sending people to Google Maps breaks the brand experience and doesn't work without signal. The map must work on GPS alone, with no mobile data.

## Goals

- Modal map opened from the Location section of a place.
- Two pins: user's live GPS position and the place's `location.lat/lng`.
- A dashed straight line between them, with distance (m/km) and a compass direction ("head northeast ↗"), updating as the user moves.
- Map style colored with the app theme (light and dark mode follow `useTheme()`).
- Toggle between styled **Map** and **Satellite**.
- The styled map works with zero internet for the app's areas (Matalom, Bato, Hilongos and the roads between).
- Zero recurring cost: no paid map APIs, no API keys with billing.

## Non-goals (this version)

- Road-following routes and turn-by-turn steps. (Planned later; see "Room for road routing".)
- Offline satellite imagery.
- Maps outside Leyte / the app's areas.
- Background location tracking.

## Anti-goals (failure even if it "works")

- Requires a paid key or billing account, now or at scale.
- The styled map shows blank tiles with no signal inside the app's areas.
- Looks like a stock Google/OSM map dropped into the app instead of matching the brand.
- Blocks the place page on a GPS fix or permission prompt; the place pin must show immediately.

## Constraints

- Expo SDK 58, expo-router, TypeScript strict. Read the v58 docs before coding (per AGENTS.md).
- The map library is native, so the app moves from Expo Go to a **development build** (`npx expo run:android` / EAS build). Expo Go stops working for testing.
- Free data licensing: OpenStreetMap data (ODbL) requires visible attribution "© OpenStreetMap contributors" on the map.
- App size: the offline map data should stay within roughly 10–30 MB.

## Approaches considered

| | Approach | Trade-off |
|---|---|---|
| A | Straight line + distance + direction | Small, reliable, fully offline. Doesn't follow roads. |
| B | On-device road routing + turn-by-turn | Needs a routing engine and road graph on the phone; no simple ready-made option for Expo; weeks of work and app size. |
| **C (chosen)** | **A now, built so a road route can replace the straight line later** | Same cost as A today; B stays possible without a rewrite. |

**Picked:** C, by the user.

For the map engine, **MapLibre** (`@maplibre/maplibre-react-native`, open source, has an Expo config plugin) is the builder's call because it's free, supports fully custom styles (so the palette can be applied), and reads offline map files. `react-native-maps` was ruled out: on Android it uses Google Maps, which can't be used offline from bundled data and limits styling.

## Design

### Entry point
- In `app/place/[id].tsx`, the Location section's coordinates `Pressable` opens the map modal instead of calling `openUrl(google maps)`. The `arrow-up-right` icon becomes a map icon. Text stays the coordinates (or "View on map", builder's call).

### Modal
- New component `src/components/PlaceMapModal.tsx`, opened with RN `Modal` like `ContactModal` in `report.tsx` (full screen, slide up; close button and Android back close it).
- Layout:
  ```
  ┌───────────────────────────────┐
  │ ✕                  [Map|Sat]  │
  │                               │
  │   ● You                       │
  │     ╲                         │
  │      ╲                        │
  │       📍 Place name           │
  │                       © OSM   │
  ├───────────────────────────────┤
  │ Place name                    │
  │ 2.4 km · head northeast ↗     │
  │ [ Recenter ]                  │
  └───────────────────────────────┘
  ```
- On open: the camera frames the place pin right away. When the first GPS fix arrives, it fits both pins with padding.
- Place pin: carmine (`palette.carmine`). User pin: a dot with an accuracy ring, in theme text color.
- Line: dashed, carmine.
- Bottom card uses theme `surface`, `text`, `textSecondary`, Plus Jakarta Sans and `type` scale, following existing app conventions.

### Location (GPS)
- Add `expo-location`. Ask for **foreground** permission only when the modal opens, never at app start.
- Use `watchPositionAsync` (high accuracy) while the modal is open; stop on close.
- GPS works without data. The first fix may take longer with no signal (no assisted GPS), so show "Finding your location…" in the card.
- Permission denied or location off: show the place pin only, with a line like "Turn on location to see how far you are" plus a button to retry/open settings.
- Distance: haversine. Direction: initial bearing converted to 8 compass points plus an arrow.

### Map styles
- **Map (offline):** a MapLibre style JSON built from the palette, with light and dark variants matching `lightTheme`/`darkTheme` (parchment/carbon land, charcoal roads, muted water, labels in theme text colors). Stored in the app, e.g. `src/map/style-light.json` / `style-dark.json`, or generated from `palette` in TypeScript.
- **Map data:** vector tiles cut from OpenStreetMap for a bounding box covering the app's areas in Leyte, bundled with the app as one file (PMTiles or MBTiles, whichever MapLibre reads reliably from a local file; see Risks). Free tools: Protomaps' `pmtiles extract` from their public planet build, or Planetiler.
- **Satellite (online only):** Esri World Imagery raster tiles (`https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}`), streamed only, never pre-downloaded or cached for offline (Esri's standard layer isn't meant for export). Shown when the toggle is on. No signal: show a short "Satellite needs internet" notice and keep the styled map. Attribution "Powered by Esri" + "Source: Esri, Maxar, Earthstar Geographics, and the GIS User Community" shown while satellite is on.
- **Licensing note:** chosen because E-Laag is free and non-commercial (user decision). If the app ever earns money, revisit: switch to Sentinel-2 Cloudless 2016 (CC BY 4.0) or an Esri developer plan.
- Attribution for OSM and the satellite provider is always visible.

### Room for road routing (the "later" in C)
- Keep the route as data: a `getRoute(from, to) → { coordinates: [lng,lat][], distanceM, steps? }` function in `src/map/route.ts`. Today it returns the straight two-point line and haversine distance. The modal draws whatever line it gets and shows `steps` if present. A future road router only replaces this function.

### Data
- No change to the `Place` type: `location.lat/lng` is enough.

## Risks / verify first

1. **Loading a local tile file in MapLibre RN.** MapLibre Native supports `pmtiles://` and `mbtiles://`, but its docs say PMTiles needs a fully specified URL and isn't covered by offline packs. **First task is a spike:** a dev build that loads the bundled Leyte file from the app's file system with no internet. If PMTiles from `file://` fails, use MBTiles; if both fail, use MapLibre offline packs downloaded once from a free host (e.g. tiles on Cloudflare R2, matching the planned backend).
2. **Dev build switch.** Confirm `@maplibre/maplibre-react-native` and its Expo plugin build cleanly on SDK 58 / RN 0.88.
3. **Bundled file size.** Measure the extract; if too big, lower max zoom (14 is plenty for this use) or tighten the bounds.

## Decided by the user

- Approach C (straight line now, road routing later).
- Satellite: Esri World Imagery, online only; the app is free and non-commercial.

## Calls made by the designer (check these)

- MapLibre + OpenStreetMap as the engine/data.
- The offline map file **ships inside the app** (works from first install). It can move to the Settings "Download for offline" button later.
- Permission asked only when the map opens; foreground only.
- Place pin shows immediately; GPS fix fits both pins when it arrives.
- 8-point compass direction plus distance; metres under 1 km, km with one decimal above.
- New files: `src/components/PlaceMapModal.tsx`, `src/map/route.ts`, `src/map/` styles and geo helpers; tile file in `assets/`.

## Left to the builder

- Exact style JSON colors and layers within the palette.
- Pin artwork, animations (follow existing `motion` tokens).
- Exact bounding box and max zoom of the extract.
