// Web has no offline map (see PlaceMapModal.web.tsx).
export const LABEL_FONT = "NotoSansMedium";
export const getGlyphsUrl = (): Promise<string> => Promise.reject(new Error("No offline labels on web"));
