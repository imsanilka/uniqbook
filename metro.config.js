const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

if (process.env.EXPO_NO_DOTENV === '1') {
  // Expo's development env module otherwise bundles dotenv files after shell settings.
  config.resolver.blockList = [
    ...[config.resolver.blockList].flat().filter(Boolean),
    /(?:^|[/\\])\.env(?:\.[^/\\]+)?$/,
  ];
}

module.exports = config;
