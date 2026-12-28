import type { UsuarioActual } from './tipos';

/** Error devuelto por la API, o de conexión cuando `estado` es 0. */
export class ErrorApi extends Error {
  constructor(public estado: number, public codigo: string, mensaje: string, public campos: Record<string, string> = {}) { super(mensaje); }
  get sinConexion() { return this.estado === 0; }
}

export interface OpcionesCliente {
  base: string;
  tipo: 'web' | 'escritorio' | 'movil';
  /** Solo clientes nativos: dónde se guarda el token de renovación (almacenamiento seguro). La web usa una cookie httpOnly. */
  almacen?: { leer(): Promise<string | null>; guardar(token: string | null): Promise<void> };
  alExpirar?(): void;
  /** Sustituye a fetch (el móvil usa expo/fetch, que sabe enviar archivos del teléfono). */
  buscar?: typeof fetch;
}
type Metodo = 'GET' | 'POST' | 'PUT' | 'DELETE';
interface Sesion { acceso: string; renovacion?: string; usuario: UsuarioActual }

/** Arma ?a=1&b=2 sin los valores vacíos. */
export function consulta(f: object): string {
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries(f)) if (v !== undefined && v !== null && v !== '') p.set(k, String(v));
  const s = p.toString();
  return s && `?${s}`;
}

/**
 * Cliente HTTP único para web, escritorio y móvil. El acceso (15 min) vive solo
 * en memoria; cuando vence se renueva una vez y se repite la petición.
 */
export function crearCliente({ base, tipo, almacen, alExpirar, buscar = (...a) => fetch(...a) }: OpcionesCliente) {
  let acceso: string | null = null;
  let renovando: Promise<UsuarioActual | null> | null = null;

  async function llamar(metodo: Metodo, ruta: string, cuerpo?: unknown, cabeceras: Record<string, string> = {}): Promise<Response> {
    const formulario = typeof FormData !== 'undefined' && cuerpo instanceof FormData;
    const control = new AbortController();
    const limite = setTimeout(() => control.abort(), formulario ? 60_000 : 20_000);
    try {
      return await buscar(`${base}${ruta}`, {
        method: metodo, credentials: tipo === 'web' ? 'same-origin' : 'omit', signal: control.signal,
        headers: {
          ...(tipo !== 'web' && { 'X-Cliente': tipo }), ...(acceso && { Authorization: `Bearer ${acceso}` }),
          ...(cuerpo !== undefined && !formulario && { 'Content-Type': 'application/json' }), ...cabeceras,
        },
        body: cuerpo === undefined ? undefined : formulario ? (cuerpo as FormData) : JSON.stringify(cuerpo),
      });
    } catch {
      throw new ErrorApi(0, 'SIN_CONEXION', 'No se pudo conectar con el servidor. Revise su conexión.');
    } finally {
      clearTimeout(limite);
    }
  }
  async function comoError(r: Response): Promise<ErrorApi> {
    const c = (await r.json().catch(() => null)) as { codigo?: string; mensaje?: string; campos?: Record<string, string> } | null;
    return new ErrorApi(r.status, c?.codigo ?? 'ERROR', c?.mensaje ?? 'El servidor no respondió correctamente. Intente de nuevo.', c?.campos);
  }
  async function guardar(s: Sesion) {
    // Primero se persiste el token rotado: si la app se cierra aquí, no se pierde la sesión.
    if (s.renovacion) await almacen?.guardar(s.renovacion);
    acceso = s.acceso;
    return s.usuario;
  }

  /** Recupera la sesión guardada. Devuelve null si no hay; lanza ErrorApi si no hay conexión. */
  function restaurar(): Promise<UsuarioActual | null> {
    renovando ??= (async () => {
      const renovacion = await almacen?.leer();
      if (almacen && !renovacion) return null;
      const r = await llamar('POST', '/api/auth/renovar', almacen ? { renovacion } : undefined);
      if (r.ok) return guardar((await r.json()) as Sesion);
      if (r.status !== 401 && r.status !== 422) throw await comoError(r);
      acceso = null;
      await almacen?.guardar(null);
      return null;
    })().finally(() => { renovando = null; });
    return renovando;
  }

  async function respuesta(metodo: Metodo, ruta: string, cuerpo?: unknown, cabeceras?: Record<string, string>): Promise<Response> {
    let r = await llamar(metodo, ruta, cuerpo, cabeceras);
    if (r.status === 401 && !ruta.startsWith('/api/auth/login')) {
      if (await restaurar()) r = await llamar(metodo, ruta, cuerpo, cabeceras);
      if (r.status === 401) alExpirar?.();
    }
    if (!r.ok) throw await comoError(r);
    return r;
  }
  async function pedir<T>(metodo: Metodo, ruta: string, cuerpo?: unknown, cabeceras?: Record<string, string>): Promise<T> {
    const r = await respuesta(metodo, ruta, cuerpo, cabeceras);
    const texto = await r.text();
    return (texto ? JSON.parse(texto) : undefined) as T;
  }

  return {
    base, restaurar, pedir,
    obtener: <T>(ruta: string) => pedir<T>('GET', ruta),
    crear: <T>(ruta: string, cuerpo: unknown = {}) => pedir<T>('POST', ruta, cuerpo),
    actualizar: <T>(ruta: string, cuerpo: unknown) => pedir<T>('PUT', ruta, cuerpo),
    eliminar: <T = void>(ruta: string) => pedir<T>('DELETE', ruta),
    archivo: async (ruta: string) => (await respuesta('GET', ruta)).blob(),
    entrar: async (correo: string, clave: string) => guardar(await pedir<Sesion>('POST', '/api/auth/login', { correo, clave })),
    async salir() {
      const renovacion = await almacen?.leer();
      acceso = null;
      await almacen?.guardar(null);
      await llamar('POST', '/api/auth/salir', almacen ? { renovacion } : undefined).catch(() => undefined);
    },
  };
}
export type Cliente = ReturnType<typeof crearCliente>;
