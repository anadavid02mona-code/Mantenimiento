# Despliegue

El servidor necesita Node.js 22 o superior, PostgreSQL 14 o superior, Git y Caddy. La API escucha solo por medio de Caddy; el puerto 4000 no debe abrirse en el cortafuegos.

## 1. Antes de empezar

Revise qué hay instalado y guarde una copia de la configuración que se va a tocar:

```bash
node -v; psql --version; caddy version; ss -ltnp; systemctl list-units --type=service --state=running
sudo cp -a /etc/caddy "/root/respaldo-caddy-$(date +%F)"
```

Si el puerto 4000 está ocupado, cambie `PORT` en `api.env` y la línea `reverse_proxy` del Caddyfile.

## 2. Primera instalación

```bash
sudo useradd --system --home /var/lib/mantenimiento --shell /usr/sbin/nologin mantenimiento
sudo mkdir -p /opt/mantenimiento/versiones /etc/mantenimiento
sudo install -d -o mantenimiento -g mantenimiento -m 750 /var/lib/mantenimiento /var/lib/mantenimiento/archivos
sudo -u postgres createuser --pwprompt mantenimiento
sudo -u postgres createdb --owner=mantenimiento mantenimiento
```

Copie [`despliegue/api.env.example`](../despliegue/api.env.example) como `/etc/mantenimiento/api.env`. Escriba ahí la contraseña de la base y un `JWT_SECRETO` generado con `openssl rand -hex 48`. Después:

```bash
sudo chown root:mantenimiento /etc/mantenimiento/api.env && sudo chmod 640 /etc/mantenimiento/api.env
sudo cp despliegue/*.service despliegue/*.timer /etc/systemd/system/ && sudo systemctl daemon-reload
sudo systemctl enable mantenimiento-api
sudo ./despliegue/publicar.sh v1.0.0
sudo systemctl enable --now mantenimiento-respaldo.timer
```

Copie [`despliegue/Caddyfile`](../despliegue/Caddyfile) como `/etc/caddy/sitios/aca-mantenimiento.caddy` (el Caddyfile principal importa esa carpeta) y aplíquelo sin cortar los otros sitios:

```bash
sudo caddy validate --config /etc/caddy/Caddyfile && sudo systemctl reload caddy
```

## 3. Primer administrador

El comando no pide ni muestra contraseñas: entrega un enlace de un solo uso para definirla.

```bash
cd /opt/mantenimiento/actual/apps/api
sudo -u mantenimiento node --env-file=/etc/mantenimiento/api.env dist/src/crear-admin.js correo@ejemplo.com "Nombre Apellido"
```

Para la sustentación se pueden cargar los datos ficticios en una base vacía. Las contraseñas salen al azar y quedan en el archivo indicado:

```bash
sudo -u mantenimiento env DEMO_CREDENCIALES=/var/lib/mantenimiento/credenciales-demo.txt node --env-file=/etc/mantenimiento/api.env dist/prisma/seed.js
```

## 4. Actualizar y volver atrás

`publicar.sh` compila en una carpeta nueva, copia la base, aplica las migraciones y cambia de versión. Si la API no responde, vuelve a la versión anterior. Las migraciones no se deshacen solas: si una fuera incompatible, restaure la copia.

Mientras el repositorio sea privado, el servidor no puede clonarlo sin una credencial. En vez de guardarla allí, se sube un paquete desde su computador y se publica desde él:

```bash
git bundle create mantenimiento.bundle desarrollo
scp mantenimiento.bundle root@SERVIDOR:/root/
ssh root@SERVIDOR "REPO=/root/mantenimiento.bundle bash /opt/mantenimiento/actual/despliegue/publicar.sh desarrollo"
```

## 5. Copias de seguridad

Cada día a las 2:30 se guardan la base y los archivos en `/var/lib/mantenimiento/respaldos`, durante 14 días. Copie esa carpeta a otro lugar: si se pierde el servidor, también se pierden las copias que viven en él.

```bash
sudo systemctl start mantenimiento-respaldo && sudo ls -l /var/lib/mantenimiento/respaldos
# Restaurar en una base nueva y revisar antes de reemplazar la actual:
sudo -u postgres createdb --owner=mantenimiento mantenimiento_restaurada
sudo -u postgres pg_restore --no-owner --role=mantenimiento -d mantenimiento_restaurada base-FECHA.dump
```

## 6. Instaladores

1. Una sola vez, en su computador: `npm run llave:android`. Crea la llave de firma fuera del repositorio.
2. Copie los tres valores de `secretos-github.txt` en GitHub: *Settings > Secrets and variables > Actions*.
3. Publique una etiqueta: `git tag v1.0.0 && git push origin v1.0.0`. GitHub Actions compila, prueba el APK en un emulador y crea la Release con el `.exe` y el `.apk`.

Guarde una copia de la llave. Sin ella no se pueden publicar actualizaciones que se instalen sobre la versión anterior.
