import type { ExpoConfig } from 'expo/config';

const PRODUCCION = 'https://aca-mantenimiento.raizclara.com';

const config: ExpoConfig = {
  name: 'Mantenimiento', slug: 'mantenimiento', scheme: 'mantenimiento', version: '1.0.0', orientation: 'portrait', icon: './assets/icono.png',
  android: {
    package: 'com.raizclara.mantenimiento', versionCode: Number(process.env.VERSION_CODE ?? 1), allowBackup: false, softwareKeyboardLayoutMode: 'resize',
    adaptiveIcon: { foregroundImage: './assets/icono-frente.png', backgroundColor: '#1f4e79' }, blockedPermissions: ['android.permission.RECORD_AUDIO', 'android.permission.SYSTEM_ALERT_WINDOW'],
  },
  web: { bundler: 'metro', output: 'single' },
  plugins: [
    ['expo-router', { asyncRoutes: false }], 'expo-sqlite', 'expo-secure-store', './plugins/firma-android.js',
    ['expo-camera', { cameraPermission: 'La cámara se usa para leer el código QR de los equipos.', microphonePermission: false, recordAudioAndroid: false }],
    ['expo-image-picker', { cameraPermission: 'La cámara se usa para tomar fotos de evidencia.', microphonePermission: false }],
  ],
  extra: { urlApi: process.env.EXPO_PUBLIC_API_URL ?? PRODUCCION },
};
export default config;
