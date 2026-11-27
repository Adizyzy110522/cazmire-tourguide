# Place Map v2 — Design

Date: 2026-11-27
Status: Draft, awaiting approval
Builds on: `2026-11-27-place-map-modal-design.md` (v1, shipped on branch `feature/place-map-modal`, tested on device as prototype 0.1.0)

## Intent

The user tested v1 on their phone and wants it to feel like a proper navigation HUD: a real road route instead of a straight line, a full-screen map with details floating on top, live heading and GPS quality, smoother rendering, and a branded intro. Everything must stay free and work offline on GPS alone, except satellite imagery.

## Goals

1. **Road route.** A solid carmine line with a red glow, following the best road path from the user to the place. Replaces the dashed straight line.
2. **Rendering.** Map mode pans and zooms smoothly with no blank areas. Satellite mode loads faster and never shows an empty screen while imagery streams in.
3. **User marker.** A heading arrow that rotates with the phone, and a glow showing GPS quality: green = good, yellow = unstable, red = low.
4. **Place pin.** A pulsing circle at its base.
5. **Full-screen HUD.** The bottom bar is removed. The map fills the screen; details float on top as overlays.
6. **HUD compass.** Live, follows the phone's heading.
7. **HUD GPS status.** `GPS · LOCATED`, `GPS · UNSTABLE`, `GPS · FAILED TO LOCATE`, with an animated satellite icon.
8. **Intro.** Each time the map opens from a place page, a neon scan sweeps top to bottom in brand carmine with an inverted-color look, highlighting roads and terrain. Then the HUD animates in.

## Non-goals

- Turn-by-turn voice or step lists. The route line and card distance are enough for now.
- Live traffic, ETA accuracy guarantees, multiple route options.
- Offline satellite imagery (Esri terms forbid bulk download).
- Routing outside the bundled Leyte box.

## Anti-goals

- Any paid service, API key with billing, or online routing server.
- An intro that blocks or delays using the map. It must be short and tap-to-skip.
- A HUD that covers so much map that the route is hard to see.
- Copying DJI's (or anyone's) actual icon artwork. The satellite icon is original, drone-HUD inspired.

## Constraints

- Expo SDK 58, development build, MapLibre RN 11.5.1 (`Map`, `Camera`, `GeoJSONSource`, `Layer`, `Marker`, `Images`), expo-location 58, TypeScript strict, jest tests.
- Offline tile bbox `124.65,10.15,124.95,10.55`, tiles z0–15.
- No glyphs offline, so no text symbol layers. Icon-only symbol layers are fine (icons come from `Images`, no glyphs needed).
- Colors from `src/theme/brand.ts`. Status colors: green `#3FB27F`, yellow `#E8B931`, red `palette.carmine` / `palette.carmineLight` on dark (builder's call within these hues).
- OSM attribution stays visible; Esri attribution while satellite is on.

## Approaches considered

**Routing**

| | Approach | Trade-off |
|---|---|---|
| **A (chosen)** | Prebuilt road graph from OSM for the bbox, bundled with the app; A* search on the phone | Free and fully offline; a one-time data prep script; a few MB added |
| B | Online routing (OSRM demo / paid APIs) | Breaks offline; demo servers forbid app use; paid APIs break zero-cost |
| C | Build the graph from the bundled vector tiles' `roads` layer | No extra download, but tile clipping and simplification make connectivity unreliable |

**Intro color effect:** RN `mixBlendMode: "difference"` on a gradient band (supported on RN 0.88, New Architecture) gives a true inverted look over the map. Alternatives (screenshots/shaders) are heavier and need extra native libraries.

**Heading:** `expo-location` `watchHeadingAsync` (compass sensor, works offline). A gyro-only library would drift and needs another native module.

## Design

### 1. Road routing (`src/map/route.ts` stays the seam)

**Data prep (build time, `scripts/build-road-graph.mjs`):**
- Source: Geofabrik `philippines-latest.osm.pbf` (free, ODbL), cut to the bbox with `osmium extract`. (The public Overpass API is overloaded and asks automated tools not to use it.)
- Keep ways with `highway` in: motorway, trunk, primary, secondary, tertiary, unclassified, residential, living_street, service, road, *_link, track, path, footway, pedestrian, steps.
- Collapse to a graph: nodes = intersections and dead ends; edges keep their full geometry, length (m), and road class.
- Output `assets/map/leyte-roads.bin` (compact binary: node coords as int32 microdegrees, edge list, geometry, class) plus a tiny loader. Target ≤ 3 MB; builder measures and reports.

**Routing profile (designer's call, user can change):** two-wheeler/tricycle/car on roads, walking paths allowed. Cost = length ÷ class speed: trunk/primary 50 km/h, secondary/tertiary 40, unclassified/residential/living_street/road/service 25, track 15, path/footway/pedestrian/steps 4 (walking pace, so they're used mainly for the last stretch). One-way is ignored (small towns, low impact).

**On device:**
- `getRoute(from, to): Route` keeps its signature. It snaps `from` and `to` to the nearest point on the nearest edge (spatial grid index), runs A* (haversine ÷ max speed heuristic), and returns road coordinates, `distanceM` along the road, and no `steps`.
- **Fallback:** if either point is more than 500 m from any road or outside the bbox, return the straight line, and the card says `No road nearby · straight line`.
- **Recompute** when the user moves more than 25 m from the last routed position. Run it after interactions so panning stays smooth.
- The card's distance comes from `route.distanceM`. This also fixes v1's deferred minor.

**Look:** two line layers on the route source: a glow (carmine, width 10, `line-blur` 6, opacity 0.45) under a solid core (carmine, width 4). Round caps and joins.

### 2. Rendering

**Map mode:**
- **Keep the camera inside the offline data:** `maxBounds` = tile bbox, `minZoom` 10, `maxZoom` 18. Blank areas outside the bbox were the most likely "rendering issue".
- **Preload:** start `getOfflineTilesUrl()` when the place page mounts, not when the modal opens, so the 3.5 MB copy is done before the tap. Load the road graph in the background at the same time.
- **Fewer native views:** the user dot, accuracy ring, glow and heading arrow become GL layers (circle layers plus an icon symbol layer via `Images`) instead of a React `Marker`. GPS updates then don't move native views during panning. The place pin stays a `Marker` because it holds the label and pulse.
- The intro scan's cover hides the first tile load (see §5).

**Satellite mode:**
- **Keep the offline vector map under the imagery** (earth, water, roads), so the screen is never empty while tiles stream in; roads draw on top at reduced opacity.
- **Faster appearance:** `raster-fade-duration` 100 ms.
- **Fewer downloads:** declare the Esri source `tileSize: 512` so MapLibre requests one zoom level lower, about 4× fewer tiles. Imagery is slightly softer (designer's call, revisit if too soft).
- **Bigger cache:** raise the ambient cache to 100 MB (`OfflineManager.setMaximumAmbientCacheSize`) so revisited areas load instantly. This is normal HTTP caching, not bulk prefetching, so it stays within Esri's terms.

### 3. Location quality and heading (`src/map/useUserLocation.ts`, new `src/map/useHeading.ts`)

`useUserLocation` adds `lastFixAt` and a derived `quality: "good" | "unstable" | "low" | "none"`:
- good: accuracy ≤ 20 m and last fix < 5 s ago
- unstable: accuracy 20–50 m, or last fix 5–15 s ago
- low: accuracy > 50 m, or last fix > 15 s ago
- none: no fix yet
A 1 s ticker re-evaluates fix age while the modal is open.

HUD status text:
- before the first fix and within 30 s: `GPS · SEARCHING` (designer's addition, so the screen doesn't say "failed" during a normal cold start)
- good: `GPS · LOCATED`
- unstable: `GPS · UNSTABLE`
- low, no fix after 30 s, or permission denied: `GPS · FAILED TO LOCATE`

`useHeading(active): { heading: number | null; accuracy: number | null }` wraps `watchHeadingAsync`. It uses `trueHeading` when ≥ 0, else `magHeading`, smoothed with a circular low-pass filter (wrap-safe at 0/360°) and throttled to about 15 updates/s. It stops when inactive.

### 4. HUD layout (full screen)

```
┌──────────────────────────────┐
│ ✕   [🛰 GPS · LOCATED]  [Map|Sat]│
│                         ( N ) │  ← compass dial + "NE 47°"
│                               │
│        ═══ route (glow) ═══   │
│    ▲ you (heading arrow,       │
│      status glow)              │
│                      ◉ pin    │  ← pulsing base + name label
│                               │
│ ┌───────────────────────┐ ⌖  │  ← floating card + recenter
│ │ Test Falls             │    │
│ │ 3.1 km by road · NE ↗  │    │
│ └───────────────────────┘    │
│                   © OSM       │
└──────────────────────────────┘
```

- The bottom bar is gone. The card is a compact floating panel (surface at ~92% opacity, hairline border, rounded `radius.md`) with margins, so the map shows around it.
- **Card content:** place name; `<road distance> by road · <compass direction>`, or `You're here`; the denied state with `Try again` / `Open settings`.
- **Top row:** close; GPS status chip; Map/Satellite toggle.
- **Compass:** a circular dial under the toggle that rotates opposite the heading, so N points to real north, plus a degree readout. When heading accuracy is low (Android accuracy 0–1), the readout says `Calibrate` (designer's call).
- **Satellite icon:** an original SVG (react-native-svg is already installed): a satellite body with panels, and two signal arcs animating outward. Good: steady pulse. Unstable: arcs flicker. Failed: arcs off, icon dimmed with a slash. Searching: arcs sweep.

### 5. Markers

- **User:** a GL circle (theme text color, white stroke), plus a glow circle (status color, blurred, opacity ~0.5), plus the accuracy ring, plus a heading arrow (icon symbol, `icon-rotate` = heading, `icon-rotation-alignment: map`). The arrow is hidden when heading is unknown.
- **Pulse rendering:** the glow pulses softly. This is done by updating `circle-radius`/`circle-opacity` from a JS animation at ~20 fps, or a static glow if that measurably hurts panning (builder decides after testing).
- **Place pin:** the existing marker, plus a pulsing ring at its base: RN `Animated` (native driver) scaling 1 → 2.2 and fading out, looping every 1.6 s, in carmine.

### 6. Intro (each open from a place page)

**Timeline (~2.4 s, tap anywhere to skip):**
1. **0–0.2 s:** the screen is covered by a theme-background panel. The map loads underneath.
2. **0.2–1.6 s:** the scan line travels top to bottom. The cover shrinks from the top, so the map is revealed above the line. The scan band (~140 px) is a vertical `LinearGradient`: transparent → `carmine` → `carmineLight` → near-white edge → transparent, with `mixBlendMode: "difference"` for the inverted look over the map as it passes.
3. **During the scan:** "neon" layers are on: roads in carmineLight with glow, water outlines brighter. They're extra `<Layer>`s on the offline source, so the style doesn't reload. After the band passes, they fade out over 0.8 s (`line-opacity` transition).
4. **1.6–2.4 s:** the HUD animates in, staggered: the top row slides down and fades, the compass scales in, the card slides up, the route line draws in (opacity).
- **Reduced motion:** if the phone has "reduce motion" on, skip the intro and fade the HUD in (designer's call).

## Order of work

1. **HUD, layout, markers, heading, GPS status, rendering fixes** (§2–5). Uses the existing straight line.
2. **Road routing** (§1). Swaps the line for the road route.
3. **Intro** (§6).

Each part ends testable on device. A new prototype build (0.2.0) comes after all three.

## Calls made by the designer (check these)

- Routing profile and speeds, ignoring one-way, the 500 m fallback rule, recompute every 25 m.
- GPS quality thresholds (20 m / 50 m, 5 s / 15 s), the extra `SEARCHING` state, 30 s before `FAILED`.
- Satellite `tileSize: 512` (fewer downloads, slightly softer) and 100 MB cache.
- Camera limits: zoom 10–18, panning locked to the offline area.
- Compass `Calibrate` hint; reduced-motion skips the intro; tap to skip the intro.
- Status colors: green `#3FB27F`, yellow `#E8B931`, red carmine.

## Left to the builder

- Exact HUD spacing, sizes and animation curves (use the `motion` tokens).
- Binary graph format details, spatial index cell size.
- Whether the user glow pulse is animated or static, based on measured panning smoothness.

## Risks / verify on device

1. **`mixBlendMode: "difference"` over a MapLibre `SurfaceView`:** blending over a SurfaceView may not composite. If it fails, switch the map to `androidView="texture"` during the intro only, or fall back to a non-inverted neon band.
2. **Heading accuracy** varies by phone; calibration prompts may be common.
3. **Road graph size and speed.** Measure the A* time on a low-end phone (target < 100 ms) and the file size (target ≤ 3 MB).
