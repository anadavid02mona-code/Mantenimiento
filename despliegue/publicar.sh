#!/usr/bin/env bash
# Publica una versión en el servidor. Uso: sudo ./publicar.sh <rama o etiqueta>
# Compila en una carpeta nueva y solo cambia el enlace si todo salió bien.
set -euo pipefail
version=${1:?Indique la rama o etiqueta}
repo=${REPO:-https://github.com/anadavid02mona-code/Mantenimiento.git}
base=/opt/mantenimiento
nueva=$base/versiones/$(date +%Y%m%d-%H%M%S)
anterior=$(readlink -f "$base/actual" 2>/dev/null || true)

git clone --quiet --depth 1 --branch "$version" "$repo" "$nueva"
cd "$nueva"
npm ci --no-audit --no-fund -w @mantenimiento/shared -w @mantenimiento/api -w @mantenimiento/web --include-workspace-root
npm run build
set -a; . /etc/mantenimiento/api.env; set +a
[ -z "$anterior" ] || sudo -u mantenimiento --preserve-env=DATABASE_URL,UPLOADS_DIR "$nueva/despliegue/respaldo.sh"
npm run db:migrate
ln -sfn "$nueva" "$base/actual.nuevo" && mv -T "$base/actual.nuevo" "$base/actual"
systemctl restart mantenimiento-api
for _ in $(seq 20); do
  if curl -sf http://127.0.0.1:"${PORT:-4000}"/api/salud >/dev/null; then echo "Versión publicada: $nueva"; exit 0; fi
  sleep 1
done
echo "La API no respondió: se vuelve a la versión anterior" >&2
if [ -n "$anterior" ]; then ln -sfn "$anterior" "$base/actual.nuevo" && mv -T "$base/actual.nuevo" "$base/actual"; systemctl restart mantenimiento-api; fi
exit 1
