const { withAppBuildGradle } = require('expo/config-plugins');

/**
 * Firma la versión final con la llave indicada en variables de entorno.
 * La llave nunca está en el repositorio: en GitHub Actions sale de los secretos.
 */
module.exports = (config) => withAppBuildGradle(config, (c) => {
  let g = c.modResults.contents;
  if (g.includes('ANDROID_KEYSTORE')) return c;
  const conFirma = g.replace(/signingConfigs\s*\{/, `signingConfigs {
        release {
            if (System.getenv('ANDROID_KEYSTORE')) {
                storeFile file(System.getenv('ANDROID_KEYSTORE'))
                storePassword System.getenv('ANDROID_KEYSTORE_PASSWORD')
                keyAlias System.getenv('ANDROID_KEY_ALIAS')
                keyPassword System.getenv('ANDROID_KEYSTORE_PASSWORD')
            }
        }`);
  const final = conFirma.replace(/(buildTypes\s*\{[\s\S]*?release\s*\{[\s\S]*?)signingConfig\s*=?\s*signingConfigs\.debug/, '$1signingConfig signingConfigs.release');
  if (conFirma === g || final === conFirma) throw new Error('No se pudo configurar la firma: cambió la plantilla de build.gradle');
  c.modResults.contents = final;
  return c;
});
