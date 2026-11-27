// Lets the bundled offline map (assets/map/region8.pmtiles), road graph
// (assets/map/region8-roads.bin) and label font (assets/map/glyphs/*.pbf)
// be required as assets.
const { getDefaultConfig } = require("expo/metro-config");

const config = getDefaultConfig(__dirname);
config.resolver.assetExts.push("pmtiles", "mbtiles", "bin", "pbf");

module.exports = config;
