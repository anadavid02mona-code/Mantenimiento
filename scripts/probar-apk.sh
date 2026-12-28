#!/usr/bin/env bash
# Instala el APK en un emulador y comprueba que abre en la pantalla de ingreso.
set -euo pipefail
paquete=com.raizclara.mantenimiento
adb install -r "$1"
adb logcat -c
adb shell monkey -p "$paquete" -c android.intent.category.LAUNCHER 1 >/dev/null
for _ in $(seq 30); do
  sleep 2
  adb shell uiautomator dump /sdcard/ui.xml >/dev/null 2>&1 || continue
  if adb shell cat /sdcard/ui.xml | grep -q 'Contraseña'; then
    adb exec-out screencap -p > captura-android.png
    echo "La aplicación abre y muestra el ingreso"; exit 0
  fi
done
adb exec-out screencap -p > captura-android.png || true
adb logcat -d -s AndroidRuntime:E ReactNativeJS:E | tail -60
echo "La aplicación no llegó a la pantalla de ingreso"; exit 1
