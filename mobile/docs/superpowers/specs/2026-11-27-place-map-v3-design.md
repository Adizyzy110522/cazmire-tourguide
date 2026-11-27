# Place map v3 — Region 8, true heading, negative-reveal intro

Builds on `2026-11-27-place-map-v2-design.md`. Everything there stands unless changed here.

## Intent

E-Laag is an offline tour guide. **Map mode must work on GPS alone**: the user's position comes from satellites and the pinned place is already in the app, so the route and its directions ("12.4 km by road · northeast ↗") must be computed on the phone with no internet. Internet is only a bonus: a faster first fix (Android does this automatically) and Satellite imagery.

v2 shipped and tested on device. Problems found:

- The road route falls back to a straight line for places outside the small Hilongos–Bato box the offline data covers.
- The heading arrow doesn't follow where the phone points.
- The compass is laggy and slightly off-centre.

The user also wants:

- town labels
- a soft edge to the map
- a "you are in" label and Cebuano tooltips
- stronger GPS use
- a reworked intro

## Goals

1. **All of Region 8 offline** (Leyte, Southern Leyte, Biliran, Samar, Northern Samar, Eastern Samar):
   - The map covers the bounding box `124.0,9.9,126.1,12.65`, cut from the Protomaps planet build at **maxzoom 15**: about 63 MB, chosen by the user for quality.
   - The road graph covers the same box.
   - Pan and zoom limits move to the new box.
2. **The route follows roads for any trip in the region, short or long.**
   - Snap the user and the place to the nearest road within **5 km** (was 500 m).
   - Draw short connectors from the true points to the snapped points, so the line visibly starts at the dot and ends at the pin.
   - The straight-line fallback only happens when there is no road within 5 km, or the two points are on networks with no road connection, such as an island with no bridge. The card copy says which.
   - Route geometry keeps the full road shape: the graph already stores way geometry.
3. **Town labels.**
   - Municipality and city names come from the map tiles' `places` layer (city/town kinds), drawn as text in Map mode and in Satellite mode, with a halo for legibility.
   - Barangay and village names are not shown.
   - Requires bundled glyphs: Noto Sans from Protomaps `basemaps-assets` (OFL), Latin range 0-255 only.
4. **Soft edge.**
   - Outside the box, the map fades into the theme background over roughly 15–25 px on screen, instead of a hard cut.
   - Same in Satellite mode; imagery is clipped to the box too, "just here for now".
5. **Heading arrow.**
   - It points where the **top edge of the phone** points, projected onto the ground, and stays right when the phone is tilted toward the user (normal holding).
   - Smoothed (eased, no jitter) but responsive.
   - New look: a minimal thin chevron (outline or thin stroke, brand carmine), **detached**, floating a short gap ahead of the dot.
6. **HUD "You are in" label.**
   - "You are in Hilongos, Leyte" (municipality, province), from bundled municipal boundaries via point-in-polygon on the phone.
   - Hidden until there's a fix.
   - Outside every boundary (at sea, or outside the region) it reads "You are outside Region 8".
7. **HUD GPS tooltip.**
   - A small tooltip slides or fades in near the GPS chip:
     - status becomes **unstable** or **failed** → "Balhin ug laing lugar nga hawan bai" (shows ~4 s; at most once per 30 s)
     - status becomes **located** → "Nadetect na ka, dawg" (shows ~3 s)
   - Copy is exactly as written. Not shown during the intro.
8. **Full GPS use.**
   - Highest-accuracy mode (`Accuracy.BestForNavigation`), a fix every 1 s.
   - On Android, prompt once per map open to enable precise or high-accuracy location if it's off (`enableNetworkProviderAsync`). Ignore refusal.
   - Show the **last known position** at once as a dimmed dot. It doesn't count as a fix: status stays SEARCHING until a live fix arrives.
   - **Warm start:** GPS starts when the place page opens, not when the map opens. One shared watcher serves both, and it stops when the place page closes.
9. **Intro: negative reveal.**
   - A second map instance, styled as a *negative*, sits over the real map during the intro:
     - land: white/parchment
     - roads: charcoal/carbon
     - water: charcoal-tinted
     - parks/terrain: faint carmine
   - The negative map is clipped so its top edge follows the scan line downward. Above the line you see the real map; below it, the negative. The map looks drawn top to bottom.
   - The scan band is **wider** (about 2× the v2 band) and **smoother**: soft multi-stop carmine gradient, eased motion with no linear start/stop jerk.
   - The negative map unmounts when the sweep ends. The HUD then animates in as in v2.
   - Tap to skip and reduce-motion skip still apply.
10. **Compass.**
    - Outline-only design: ring, ticks, and an outlined N chevron. No filled disc; a subtle shadow keeps it legible over imagery.
    - Every element is geometrically centred on the outer ring.
    - Turns at display rate, smoothly, with no 359°→0° spin.

## Non-goals

- Ferry routes, or turn-by-turn instructions.
- Satellite imagery offline.
- Region-wide barangay labels or barangay-level "you are in".
- iOS tuning (the user tests on Android; iOS must still build and run).

## Anti-goals

- Anything that needs internet for Map mode, routing, labels, "you are in", or heading.
- Heading updates that re-render the modal or restyle the map every frame (v2's render test must stay green).
- An intro that delays the usable map beyond v2's 2.4 s, or stutters badly.

## Constraints

- Zero cost; free and non-commercial. Data licences: OSM/ODbL and Protomaps, OFL fonts. Attribution as in v2.
- Expo SDK 58 dev build. New native packages need a rebuild, which is fine: the user builds via EAS. Read the Expo v58 docs before using an API.
- RN 0.88 New Architecture; no InteractionManager.
- App is portrait-locked.

## Approaches

**Intro reveal**

| | Approach | Trade-off |
|-|---|---|
| A | **Two maps during the intro (chosen).** The negative-styled map renders in a TextureView inside a clipping container whose top edge tracks the scan line. | Looks exactly as asked. Costs a heavier first ~2.4 s. |
| B | One map that starts negative and fades to normal. | Lighter, but the whole map changes at once: not "drawn top to bottom". |

**Heading**

| | Approach | Trade-off |
|-|---|---|
| A | **The phone's fused rotation sensor via `expo-sensors` (chosen).** Read at ~60 Hz and compute the direction of the phone's top edge from the full rotation. Shared by the arrow and the compass. | One new free Expo package. Correct when tilted; fast. |
| B | Keep expo-location heading and smooth it harder. | Can't fix it. expo-location on Android runs `getOrientation` on raw accelerometer+magnetometer at ~5 Hz, which is only correct with the phone flat, and its 2° delta check breaks at the ±180° wrap. |

## Decided how

- **Heading maths.**
  - From the device→world rotation (world = East, North, Up), take the device's +Y axis (top edge) and −Z axis (out of the back).
  - Sum their horizontal components; heading = `atan2(east, north)`.
  - Flat → the top edge rules. Upright → the back rules. They agree in between, so there is no jump.
  - Magnetic north is acceptable: declination in Region 8 is under ~1.5°.
- **Arrow and compass rendering.**
  - Driven by Animated values on the native driver, updated from the sensor stream, with an unwrapped (continuous) angle.
  - The arrow is an RN view on a MapLibre `Marker` at the user position, not a symbol layer, so it turns without restyling the map.
  - If the map can rotate, subtract the map bearing.
  - The compass text label updates at most ~10×/s.
- **Map style changes.**
  - Add a text symbol layer for places (city/town).
  - Glyphs URL points at the bundled fonts.
  - Edge feather: a fill of world-minus-box in the background colour, plus a blurred line along the box edge, drawn above all map layers (and above the satellite raster) but below nav layers and markers.

## Left to the builder

- **Glyph delivery.** Find a mechanism MapLibre native accepts for local glyphs: `asset://`, or copying into the document directory and using `file://`. Verify with an export, and reason about the device.
- **Municipal boundaries.**
  - Source: OSM `admin_level=6` relations from the existing Philippines PBF (preferred: same licence as the map), or geoBoundaries PHL ADM3.
  - Simplify to about 0.5 MB or less.
  - Province from `admin_level=4` containment, or the boundary's tags.
- **Road graph scope.**
  - Region-scale size budget **≤ 15 MB**. If over, drop footpaths (class 4) first.
  - Keep every connected component with at least ~500 nodes (Leyte–Samar–Biliran are bridge-connected), not only the largest.
- **Routing performance.**
  - Budget: the longest in-region trip computes in **≤ 1 s** on a mid-range phone, and never blocks a frame for long. Chunk, yield, or limit search as needed.
  - Recompute only when the user leaves the drawn route by more than ~40 m (or after the snap target changes), not on every 25 m of movement.
- **Intro sync.**
  - Both maps get the same camera. Start the sweep when both styles have loaded, with a ~1.5 s cap.
  - If the negative map isn't ready by then, run the v2-style cover sweep instead.
- **Fallback if `DeviceMotion` isn't north-referenced.** If `expo-sensors` on Android or iOS gives a heading that isn't referenced to north, combine it with `Magnetometer` + accelerometer. Same projection maths.

## Risks (device checks)

- APK grows by about 75 MB (63 MB map + road graph + fonts).
- Two GL maps during the intro on low-end phones.
- Glyph loading from a local path on device.
- Time to first fix offline: no A-GPS without data, so 30 s to a few minutes in open sky is normal. The warm start and last-known position hide most of it.
- Routing time on region-scale graphs in JS.
