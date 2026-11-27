// Web has no offline map (see PlaceMapModal.web.tsx); MapLibre can't load in
// a browser, so these are no-ops there.
export function preloadMapData(): void {}
export function configureMapCache(): void {}
