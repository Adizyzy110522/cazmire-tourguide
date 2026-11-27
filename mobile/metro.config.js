// Lets the bundled offline map file (assets/map/leyte.pmtiles) be required as an asset.
const { getDefaultConfig } = require("expo/metro-config");

const config = getDefaultConfig(__dirname);
config.resolver.assetExts.push("pmtiles", "mbtiles");

module.exports = config;
