import { z } from 'zod';
import { rutasDocumentadas } from './ruta';

const aJson = (e: z.ZodType) => {
  const s = z.toJSONSchema(e, { io: 'input', unrepresentable: 'any' }) as Record<string, unknown>;
  delete s.$schema;
  return s;
};

/** Construye el documento OpenAPI 3.1 a partir de las rutas registradas y sus esquemas Zod. */
export function documentoOpenApi(servidor: string) {
  const paths: Record<string, Record<string, unknown>> = {};
  for (const { metodo, ruta, modulo, def } of rutasDocumentadas) {
    const parametros: unknown[] = [...ruta.matchAll(/:(\w+)/g)].map((m) => ({ name: m[1], in: 'path', required: true, schema: { type: 'string' } }));
    if (def.consulta) {
      const s = aJson(def.consulta) as { properties?: Record<string, unknown>; required?: string[] };
      for (const [name, schema] of Object.entries(s.properties ?? {})) parametros.push({ name, in: 'query', required: false, schema });
    }
    const roles = def.acceso === 'publica' ? 'Pública' : def.acceso === 'todos' ? 'Cualquier usuario con sesión' : def.acceso.join(', ');
    const cuerpo = def.recibeArchivo
      ? { 'multipart/form-data': { schema: { type: 'object', properties: { archivo: { type: 'string', format: 'binary' } }, required: ['archivo'] } } }
      : def.cuerpo && { 'application/json': { schema: aJson(def.cuerpo) } };
    (paths[ruta.replace(/:(\w+)/g, '{$1}')] ??= {})[metodo] = {
      tags: [modulo], summary: def.resumen, description: `Acceso: ${roles}`, parameters: parametros,
      ...(cuerpo && { requestBody: { required: true, content: cuerpo } }),
      ...(def.acceso === 'publica' && { security: [] }),
      responses: {
        [metodo === 'post' ? '201' : '200']: { description: 'Correcto', ...(def.produce && { content: { [def.produce]: {} } }) },
        ...(def.acceso !== 'publica' && { 401: { description: 'Sin sesión' }, 403: { description: 'Sin permiso' } }),
        ...(def.cuerpo && { 422: { description: 'Datos no válidos' } }),
      },
    };
  }
  return {
    openapi: '3.1.0',
    info: { title: 'API de Mantenimiento', version: '1.0.0', description: 'API única para los clientes web, escritorio y móvil.' },
    servers: [{ url: servidor }],
    components: { securitySchemes: { bearer: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' } } },
    security: [{ bearer: [] }],
    paths,
  };
}
