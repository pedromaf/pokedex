const fs = require('node:fs');
const path = require('node:path');
const { withDangerousMod } = require('expo/config-plugins');

module.exports = function withAssetPack(config) {
  return withDangerousMod(config, [
    'android',
    (config) => {
      const source = path.join(config.modRequest.projectRoot, 'public', 'pack');
      const target = path.join(config.modRequest.platformProjectRoot, 'app', 'src', 'main', 'assets', 'pack');
      fs.rmSync(target, { recursive: true, force: true });
      fs.cpSync(source, target, { recursive: true });
      return config;
    },
  ]);
};
