// Crea la llave que firma el APK, FUERA del repositorio, y deja en un archivo los valores para los secretos de GitHub.
// Uso: node scripts/crear-llave-android.mjs [carpeta]   (necesita keytool, incluido en Java)
import { execFileSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join, relative, resolve, isAbsolute } from 'node:path';

const carpeta = resolve(process.argv[2] ?? join(homedir(), 'mantenimiento-firma'));
const dentro = relative(resolve(import.meta.dirname, '..'), carpeta);
if (!dentro.startsWith('..') && !isAbsolute(dentro)) { console.error('Elija una carpeta fuera del repositorio.'); process.exit(1); }
const llave = join(carpeta, 'mantenimiento.jks');
if (existsSync(llave)) { console.error(`Ya existe ${llave}. No se reemplaza: sin ella no se pueden publicar actualizaciones.`); process.exit(1); }
mkdirSync(carpeta, { recursive: true });
const clave = randomBytes(24).toString('hex');
execFileSync('keytool', ['-genkeypair', '-keystore', llave, '-storepass:env', 'CLAVE_LLAVE', '-keypass:env', 'CLAVE_LLAVE', '-alias', 'mantenimiento', '-keyalg', 'RSA', '-keysize', '4096', '-validity', '10000', '-dname', 'CN=Mantenimiento'], { env: { ...process.env, CLAVE_LLAVE: clave }, stdio: ['ignore', 'ignore', 'inherit'] });
writeFileSync(join(carpeta, 'secretos-github.txt'), `ANDROID_KEY_ALIAS\nmantenimiento\n\nANDROID_KEYSTORE_PASSWORD\n${clave}\n\nANDROID_KEYSTORE_BASE64\n${readFileSync(llave).toString('base64')}\n`, { mode: 0o600 });
console.log(`Llave creada en ${carpeta}\nCopie los tres valores de secretos-github.txt en GitHub > Settings > Secrets and variables > Actions, y guarde una copia de la carpeta en un lugar seguro.`);
