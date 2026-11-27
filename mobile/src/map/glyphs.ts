import { Asset } from "expo-asset";
import { Directory, File, Paths } from "expo-file-system";

// Font for offline map labels (town names): Noto Sans Medium, Latin range
// 0-255, from Protomaps basemaps-assets (SIL OFL, see assets/map/glyphs/OFL.txt).
// MapLibre reads glyphs from a URL template, so the bundled file is copied
// once into <documents>/glyphs/<fontstack>/<range>.pbf and read via file://.
// The stack name has no spaces so the URL needs no escaping.

export const LABEL_FONT = "NotoSansMedium";

let urlPromise: Promise<string> | null = null;

export function getGlyphsUrl(): Promise<string> {
  urlPromise ??= (async () => {
    const root = new Directory(Paths.document, "glyphs");
    const dir = new Directory(root, LABEL_FONT);
    const target = new File(dir, "0-255.pbf");
    if (!target.exists) {
      const asset = Asset.fromModule(require("../../assets/map/glyphs/NotoSansMedium-0-255.pbf"));
      await asset.downloadAsync();
      if (!asset.localUri) throw new Error("Label font could not be loaded");
      dir.create({ intermediates: true, idempotent: true });
      await new File(asset.localUri).copy(target);
    }
    return `${root.uri.replace(/\/?$/, "/")}{fontstack}/{range}.pbf`;
  })();
  urlPromise.catch(() => {
    urlPromise = null; // let the next call try again
  });
  return urlPromise;
}
