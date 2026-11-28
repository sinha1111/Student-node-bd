const { getDefaultConfig } = require("expo/metro-config");

const config = getDefaultConfig(__dirname);

// Prevent Metro from watching server-side packages that create temp dirs
config.resolver.blockList = [
  /[/\\]node_modules[/\\]multer[/\\]/,
];

module.exports = config;
