// Learn more https://docs.expo.dev/guides/customizing-metro
const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

// Bundle the on-device prayer-mat model as an asset.
config.resolver.assetExts.push('tflite');

module.exports = config;
