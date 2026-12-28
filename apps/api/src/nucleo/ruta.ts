import { erroresPorCampo, type Rol } from '@mantenimiento/shared';
import { Router, type Request, type RequestHandler, type Response } from 'express';
import { z } from 'zod';
import { autenticar, type UsuarioSesion } from './autenticacion';
import { invalido, prohibido } from './errores';
import { atenderRepetida, guardarRespuesta, liberarClave } from './idempotencia';

type Metodo = 'get' | 'post' | 'put' | 'patch' | 'delete';

export interface Contexto<B = unknown, Q = unknown> {
  req: Request; res: Response; usuario: UsuarioSesion; cuerpo: B; consulta: Q;
  /** Parámetro numérico de la ruta, ya validado. */
  id: (nombre?: string) => number;
}

interface Definicion<B extends z.ZodType, Q extends z.ZodType> {
  resumen: string;
  /** Quién puede usarla. 'publica' no exige sesión y 'todos' admite cualquier rol. */
  acceso: 'publica' | 'todos' | Rol[];
  cuerpo?: B; consulta?: Q;
  antes?: RequestHandler[];
  /** Tipo de contenido cuando no responde JSON. */
  produce?: string;
  recibeArchivo?: boolean;
}

export interface RutaDocumentada { metodo: Metodo; ruta: string; modulo: string; def: Definicion<z.ZodType, z.ZodType> }
/** Todas las rutas registradas. De aquí sale la documentación OpenAPI, así que siempre coincide con el código. */
export const rutasDocumentadas: RutaDocumentada[] = [];

/** Crea el router de un módulo. Cada ruta declara permisos y validación, y nadie puede olvidarlos porque son obligatorios. */
export function crearModulo(modulo: string, base: string) {
  const router = Router();

  function ruta<B extends z.ZodType = z.ZodUnknown, Q extends z.ZodType = z.ZodUnknown>(
    metodo: Metodo, camino: string, def: Definicion<B, Q>, controlador: (c: Contexto<z.output<B>, z.output<Q>>) => unknown,
  ) {
    rutasDocumentadas.push({ metodo, ruta: base + camino, modulo, def });

    const permitir: RequestHandler = async (req, res, next) => {
      if (def.acceso !== 'publica') {
        const usuario = await autenticar(req);
        if (def.acceso !== 'todos' && !def.acceso.includes(usuario.rol)) throw prohibido();
        res.locals.usuario = usuario;
      }
      next();
    };

    const ejecutar: RequestHandler = async (req, res) => {
      const validar = <T extends z.ZodType>(esquema: T | undefined, valor: unknown) => {
        if (!esquema) return undefined as z.output<T>;
        const r = esquema.safeParse(valor ?? {});
        if (!r.success) throw invalido('Revise los datos ingresados', erroresPorCampo(r.error));
        return r.data;
      };
      const cuerpo = validar(def.cuerpo, req.body);
      const consulta = validar(def.consulta, req.query);
      const id = (nombre = 'id') => {
        const n = Number(req.params[nombre]);
        if (!Number.isInteger(n) || n <= 0 || n > 2_147_483_647) throw invalido('Identificador no válido');
        return n;
      };
      const usuario = res.locals.usuario as UsuarioSesion;
      if (usuario && metodo !== 'get' && (await atenderRepetida(req, res, usuario.id))) return;
      let resultado: unknown;
      try {
        resultado = await controlador({ req, res, usuario, cuerpo, consulta, id });
      } catch (e) {
        await liberarClave(res);
        throw e;
      }
      if (res.headersSent) return;
      const estado = resultado === undefined ? 200 : metodo === 'post' ? 201 : 200;
      const respuesta = resultado ?? { ok: true };
      await guardarRespuesta(res, estado, respuesta);
      res.status(estado).json(respuesta);
    };

    router[metodo](camino || '/', permitir, ...(def.antes ?? []), ejecutar);
  }
  return { router, ruta, base };
}
