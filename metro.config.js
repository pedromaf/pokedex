const path = require('node:path');
const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

function folderPattern(folder) {
  const escaped = path
    .resolve(__dirname, folder)
    .replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    .replace(/\\\\|\//g, '[\\\\/]')
    .replace(/^([a-zA-Z]):/, (_match, drive) => `[${drive.toLowerCase()}${drive.toUpperCase()}]:`);
  return new RegExp(`^${escaped}[\\\\/].*$`);
}

config.resolver.blockList = [
  config.resolver.blockList,
  ...['.cache', 'dist', 'supabase', 'scripts', 'public', 'plugins'].map(folderPattern),
]
  .flat()
  .filter(Boolean);

if (!config.resolver.assetExts.includes('db')) config.resolver.assetExts.push('db');

module.exports = config;
