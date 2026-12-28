const { getDefaultConfig } = require('expo/metro-config');
const path = require('node:path');

// packages/shared vive fuera de esta carpeta: Metro debe vigilarla y resolver sus dependencias desde aquí.
const config = getDefaultConfig(__dirname);
config.watchFolders = [path.resolve(__dirname, '../../packages/shared')];
config.resolver.nodeModulesPaths = [path.resolve(__dirname, 'node_modules')];
module.exports = config;
