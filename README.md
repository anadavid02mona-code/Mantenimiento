# SIGTEC

**Sistema Integral de Gestión Tecnológica: módulo de gestión de mantenimiento.** Sirve para administrar el mantenimiento de los equipos de cómputo de una organización: inventario, fallas reportadas, órdenes de trabajo, mantenimientos preventivos y repuestos. Tiene tres aplicaciones (web, escritorio y móvil) que comparten una sola API y una sola base de datos, así que un cambio hecho en una se ve en las demás.

Proyecto ACA de Arquitectura de Software, Ingeniería de Sistemas.

| Entrega | Dónde |
|---|---|
| Web | <https://aca-mantenimiento.raizclara.com> |
| Escritorio (`.exe`) y móvil (`.apk`) | [Releases](https://github.com/anadavid02mona-code/Mantenimiento/releases) |
| Documentación de la API | `/api/docs` en el mismo dominio |
| Explicación del código | [docs/explicacion-codigo.md](docs/explicacion-codigo.md) |
| Diagramas | [docs/diagramas](docs/diagramas/README.md) |
| Script de la base de datos | [database/crear-base.sql](database/crear-base.sql) |
| Guion del video | [docs/guion-video.md](docs/guion-video.md) |
| Guía de estudio | [docs/estudio.md](docs/estudio.md) |
| Estado del proyecto | [docs/progreso.md](docs/progreso.md) |

## Qué hace cada aplicación

- **Web:** todos los módulos. El supervisor crea, asigna y cierra órdenes, y gestiona equipos, preventivos con calendario, repuestos y reportes en PDF y Excel. El administrador puede hacer lo mismo y además configura usuarios, sedes, áreas y listas de chequeo, y consulta la auditoría. El técnico atiende sus órdenes. El usuario reporta fallas y sigue sus solicitudes.
- **Escritorio (Windows):** gestión de equipos, órdenes y solicitudes. Además detecta, con permiso de la persona, la marca, el modelo, el serial, el procesador, la memoria, el disco y el sistema operativo del computador, y lo registra o actualiza en el inventario.
- **Móvil (Android):** para el técnico. Ve sus órdenes, escanea el QR del equipo, responde la lista de chequeo, usa repuestos, toma fotos y recoge la firma. Funciona sin conexión y envía los cambios cuando vuelve la señal.

Flujo de una orden: `Pendiente > Asignada > En proceso > En espera de repuesto > Finalizada > Cerrada`, o `Cancelada`.

## Tecnologías

| Parte | Tecnología |
|---|---|
| API | Node.js, Express 5, TypeScript, Prisma, PostgreSQL, zod, Argon2, JWT |
| Web | React 19, Vite, Tailwind CSS, React Query, Recharts |
| Escritorio | Electron, React |
| Móvil | React Native con Expo, SQLite, SecureStore |
| Pruebas | Vitest, Supertest, Playwright |
| Entrega | GitHub Actions, Caddy, systemd |

## Estructura

```
apps/api         API REST: rutas, controladores, servicios y repositorios
apps/web         Aplicación web
apps/desktop     Aplicación de escritorio
apps/mobile      Aplicación móvil
packages/shared  Validaciones, estados y cliente HTTP que usan todas
database         Script SQL de creación
despliegue       Archivos del servidor
docs             Documentación
e2e              Pruebas de recorrido completo
scripts          Utilidades
```

## Ejecutar en su computador

Requisitos: Node.js 22 o superior, Git y PostgreSQL 14 o superior. En Windows, si PostgreSQL ya está instalado, `db:local` crea una base aparte en el puerto 5433 sin tocar la suya.

```bash
git clone https://github.com/anadavid02mona-code/Mantenimiento.git
cd Mantenimiento
npm install
npm run db:local
```

Copie `apps/api/.env.example` como `apps/api/.env` y escriba en `JWT_SECRETO` el resultado de:

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

Luego cree las tablas y los datos ficticios (4 usuarios, 25 equipos y 40 órdenes):

```bash
npm run generate -w @mantenimiento/api
npm run db:migrate
npm run db:seed
```

Las contraseñas de las cuatro cuentas se generan al azar y quedan en `apps/api/credenciales-demo.txt`, que no se sube a Git.

**API y web**, cada una en su terminal. La web abre en <http://localhost:5173> y la documentación en <http://localhost:4000/api/docs>:

```bash
npm run dev:api
npm run dev:web
```

**Escritorio.** Usa la API de producción, salvo que se indique otra (en PowerShell):

```powershell
$env:MANTENIMIENTO_API = "http://localhost:4000"; npm run dev:desktop
```

Para crear el instalador en `apps/desktop/release`: `npm run installer -w @mantenimiento/desktop`.

**Móvil.** Con un teléfono en la misma red, use la IP de su computador:

```powershell
cd apps/mobile; npm install
$env:EXPO_PUBLIC_API_URL = "http://192.168.1.10:4000"; npx expo start
```

El `.apk` lo genera GitHub Actions; los pasos están en [docs/despliegue.md](docs/despliegue.md#6-instaladores).

## Variables de entorno de la API

| Variable | Para qué sirve |
|---|---|
| `PORT`, `HOST` | Puerto e interfaz de red; en el servidor `HOST` es `127.0.0.1` |
| `DATABASE_URL` | Conexión a PostgreSQL |
| `JWT_SECRETO` | Firma de los accesos; 32 caracteres o más |
| `URL_WEB` | Dirección pública, usada en los enlaces de recuperación |
| `CORS_ORIGENES` | Otros orígenes web permitidos, separados por comas |
| `UPLOADS_DIR` | Carpeta de fotos y firmas |
| `PROXIES` | Proxies de confianza delante de la API (1 con Caddy) |
| `SMTP_*` | Correo para recuperar contraseñas. Sin él, el administrador genera el enlace desde Usuarios |

## Pruebas

```bash
npm run lint
npm run typecheck
npm test
```

`npm test` cubre API, código compartido y escritorio; las de la API crean solas sus bases terminadas en `_test`. Las del móvil: `npx vitest run --root apps/mobile`.

Recorridos completos con navegador real (requieren la API y la web en marcha, y Microsoft Edge). Para el móvil, `CORS_ORIGENES` debe incluir `http://localhost:8081`:

```bash
npm run exportar:movil
npm run e2e:movil
npm run build -w @mantenimiento/desktop
npm run e2e:escritorio
```

## Instalar las aplicaciones

- **Windows:** ejecute el `.exe`. No tiene certificado comercial, por lo que Windows puede mostrar "Windows protegió su PC": elija *Más información* y *Ejecutar de todas formas*.
- **Android 7 o superior:** abra el `.apk` y permita instalar aplicaciones de ese origen.

## Integrantes

- Erika Cristina Suarez Ortiz
- Nancy Johanna Ochoa Albarracín
- Luis Carlos Gómez
- Ana Milena David Mona

## Origen

La idea y parte de las reglas parten de un módulo de mantenimiento anterior de uso interno. El código de este repositorio se escribió de nuevo y corrige los errores encontrados en aquel; no contiene datos de esa organización.
