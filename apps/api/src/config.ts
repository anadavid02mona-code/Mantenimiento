import { resolve } from 'node:path';
import { z } from 'zod';

const opcional = z.string().optional().transform((v) => v || undefined);
const esquema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().default(4000),
  /** Interfaz de red. En el servidor es 127.0.0.1, porque Caddy está delante. */
  HOST: z.string().default('0.0.0.0'),
  DATABASE_URL: z.string().min(1),
  JWT_SECRETO: z.string().min(32, 'JWT_SECRETO debe tener al menos 32 caracteres'),
  URL_WEB: z.url().default('http://localhost:5173'),
  CORS_ORIGENES: z.string().default(''),
  UPLOADS_DIR: z.string().default('./uploads'),
  SMTP_HOST: opcional, SMTP_PORT: z.coerce.number().default(587), SMTP_USUARIO: opcional, SMTP_CLAVE: opcional, SMTP_REMITENTE: opcional,
  PROXIES: z.coerce.number().default(0),
});

const r = esquema.safeParse(process.env);
if (!r.success) {
  console.error('Configuración no válida:\n' + r.error.issues.map((i) => ` - ${i.path.join('.')}: ${i.message}`).join('\n'));
  process.exit(1);
}
export const config = {
  ...r.data,
  produccion: r.data.NODE_ENV === 'production',
  origenes: r.data.CORS_ORIGENES.split(',').map((o) => o.trim()).filter(Boolean),
  carpetaArchivos: resolve(r.data.UPLOADS_DIR),
};
