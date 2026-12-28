#!/usr/bin/env bash
# Guarda la base y los archivos subidos. Conserva 14 días. Restaurar: vea docs/despliegue.md
set -euo pipefail
umask 077
destino=${RESPALDOS_DIR:-/var/lib/mantenimiento/respaldos}
sello=$(date +%Y%m%d-%H%M%S)
mkdir -p "$destino"
pg_dump --format=custom --file="$destino/.base-$sello.dump" "${DATABASE_URL%%\?*}"
pg_restore --list "$destino/.base-$sello.dump" >/dev/null # comprueba que la copia se puede leer
mv "$destino/.base-$sello.dump" "$destino/base-$sello.dump"
tar -czf "$destino/archivos-$sello.tar.gz" -C "$UPLOADS_DIR" .
find "$destino" -maxdepth 1 -type f \( -name 'base-*.dump' -o -name 'archivos-*.tar.gz' \) -mtime +14 -delete
echo "Copia $sello lista"
