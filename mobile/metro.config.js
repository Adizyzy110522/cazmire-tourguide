// Lets the bundled offline map (assets/map/leyte.pmtiles) and road graph
// (assets/map/leyte-roads.bin) be required as assets.
const { getDefaultConfig } = require("expo/metro-config");

const config = getDefaultConfig(__dirname);
config.resolver.assetExts.push("pmtiles", "mbtiles", "bin");

module.exports = config;
