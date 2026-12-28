import { etiqueta } from '@mantenimiento/shared';
import { AlertCircle, ChevronLeft, ChevronRight, Inbox, Loader2, Search, X, type LucideIcon } from 'lucide-react';
import {
  createContext, useContext, useEffect, useId, useRef, useState, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes,
} from 'react';
import { api, mensajeDe } from '../lib/api';

const VARIANTES = {
  principal: 'bg-marca-700 text-white hover:bg-marca-800', secundario: 'border border-borde bg-white hover:bg-slate-50',
  peligro: 'bg-red-700 text-white hover:bg-red-800', texto: 'text-marca-700 hover:bg-marca-50',
};
interface PropsBoton extends ButtonHTMLAttributes<HTMLButtonElement> { variante?: keyof typeof VARIANTES; icono?: LucideIcon; cargando?: boolean }
export function Boton({ variante = 'principal', icono: Icono, cargando, children, className = '', disabled, ...p }: PropsBoton) {
  return (
    <button type="button" {...p} disabled={disabled || cargando} aria-busy={cargando}
      className={`inline-flex min-h-9 items-center justify-center gap-2 whitespace-nowrap rounded-md px-3 py-1.5 font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-60 ${VARIANTES[variante]} ${className}`}>
      {cargando ? <Loader2 size={16} className="animate-spin" aria-hidden /> : Icono && <Icono size={16} aria-hidden />}{children}
    </button>
  );
}
export function BotonIcono({ icono: Icono, titulo, ...p }: { icono: LucideIcon; titulo: string } & ButtonHTMLAttributes<HTMLButtonElement>) {
  return <button type="button" {...p} title={titulo} aria-label={titulo} className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-md text-tinta-suave hover:bg-slate-100 hover:text-tinta disabled:opacity-40"><Icono size={17} aria-hidden /></button>;
}

interface PropsCampo { rotulo: string; error?: string; ayuda?: string; className?: string }
function Marco({ id, rotulo, error, ayuda, className = '', children, obligatorio }: PropsCampo & { id: string; children: ReactNode; obligatorio?: boolean }) {
  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1 block font-medium">{rotulo}{obligatorio && <span className="text-red-700" aria-hidden> *</span>}</label>
      {children}
      {error ? <p id={`${id}-m`} className="mt-1 text-xs text-red-700">{error}</p> : ayuda && <p id={`${id}-m`} className="mt-1 text-xs text-tinta-suave">{ayuda}</p>}
    </div>
  );
}
const aria = (id: string, p: PropsCampo) => ({ id, 'aria-invalid': !!p.error, 'aria-describedby': p.error || p.ayuda ? `${id}-m` : undefined });

export function Entrada({ rotulo, error, ayuda, className, required, ...p }: PropsCampo & Omit<InputHTMLAttributes<HTMLInputElement>, 'className'>) {
  const id = useId();
  return <Marco {...{ id, rotulo, error, ayuda, className }} obligatorio={required}><input {...p} {...aria(id, { rotulo, error, ayuda })} aria-required={required} className="control" /></Marco>;
}
export function AreaTexto({ rotulo, error, ayuda, className, required, ...p }: PropsCampo & Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, 'className'>) {
  const id = useId();
  return <Marco {...{ id, rotulo, error, ayuda, className }} obligatorio={required}><textarea rows={3} {...p} {...aria(id, { rotulo, error, ayuda })} aria-required={required} className="control" /></Marco>;
}
export function Selector({ rotulo, error, ayuda, className, required, opciones, vacio = 'Seleccione…', ...p }: PropsCampo & Omit<SelectHTMLAttributes<HTMLSelectElement>, 'className'> & {
  opciones: readonly string[] | { id: number | string; nombre: string }[]; vacio?: string | null;
}) {
  const id = useId();
  return (
    <Marco {...{ id, rotulo, error, ayuda, className }} obligatorio={required}>
      <select {...p} {...aria(id, { rotulo, error, ayuda })} aria-required={required} className="control">
        {vacio !== null && <option value="">{vacio}</option>}
        {opciones.map((o) => (typeof o === 'string' ? <option key={o} value={o}>{etiqueta(o)}</option> : <option key={o.id} value={o.id}>{o.nombre}</option>))}
      </select>
    </Marco>
  );
}
export function Casilla({ rotulo, checked, onChange }: { rotulo: string; checked: boolean; onChange(v: boolean): void }) {
  return <label className="flex min-h-9 items-center gap-2 font-medium"><input type="checkbox" className="h-4 w-4 accent-marca-700" checked={checked} onChange={(e) => onChange(e.target.checked)} />{rotulo}</label>;
}
export function Buscador({ valor = '', alCambiar, texto = 'Buscar' }: { valor?: string; alCambiar(v: string): void; texto?: string }) {
  const [v, setV] = useState(valor);
  const cambiar = useRef(alCambiar);
  useEffect(() => { cambiar.current = alCambiar; });
  useEffect(() => { setV(valor); }, [valor]);
  useEffect(() => { if (v === valor) return; const t = setTimeout(() => cambiar.current(v.trim()), 350); return () => clearTimeout(t); }, [v, valor]);
  return (
    <div className="relative min-w-52 flex-1">
      <Search size={16} className="pointer-events-none absolute left-3 top-2.5 text-tinta-suave" aria-hidden />
      <input type="search" value={v} onChange={(e) => setV(e.target.value)} placeholder={texto} aria-label={texto} className="control pl-9" maxLength={100} />
    </div>
  );
}

const TONOS: Record<string, string> = {
  OPERATIVO: 'verde', FINALIZADA: 'verde', CERRADA: 'gris', CANCELADA: 'gris', DADO_DE_BAJA: 'gris', RECHAZADA: 'gris', BAJA: 'gris',
  EN_MANTENIMIENTO: 'ambar', EN_ESPERA_REPUESTO: 'ambar', PENDIENTE: 'ambar', ALTA: 'ambar', FUERA_DE_SERVICIO: 'rojo', CRITICA: 'rojo', VENCIDA: 'rojo',
  ASIGNADA: 'azul', EN_PROCESO: 'azul', CONVERTIDA: 'azul', PREVENTIVO: 'azul', MEDIA: 'azul', CORRECTIVO: 'gris',
};
const COLORES: Record<string, string> = {
  verde: 'bg-green-50 text-green-800 ring-green-600/30', ambar: 'bg-amber-50 text-amber-900 ring-amber-600/40', rojo: 'bg-red-50 text-red-800 ring-red-600/30',
  azul: 'bg-marca-50 text-marca-800 ring-marca-500/30', gris: 'bg-slate-100 text-slate-700 ring-slate-500/30',
};
export function Insignia({ valor, texto }: { valor: string; texto?: string }) {
  return <span className={`inline-flex shrink-0 self-center whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset ${COLORES[TONOS[valor] ?? 'gris']}`}>{texto ?? etiqueta(valor)}</span>;
}

export function Encabezado({ titulo, detalle, children }: { titulo: ReactNode; detalle?: ReactNode; children?: ReactNode }) {
  return (
    <header className="mb-4 flex flex-wrap items-start justify-between gap-3">
      <div className="min-w-0"><h1>{titulo}</h1>{detalle && <p className="mt-0.5 text-tinta-suave">{detalle}</p>}</div>
      <div className="flex flex-wrap gap-2">{children}</div>
    </header>
  );
}
export const Tarjeta = ({ titulo, accion, children, className = '' }: { titulo?: string; accion?: ReactNode; children: ReactNode; className?: string }) => (
  <section className={`tarjeta min-w-0 p-4 ${className}`}>
    {(titulo || accion) && <div className="mb-3 flex items-center justify-between gap-2">{titulo && <h2>{titulo}</h2>}{accion}</div>}{children}
  </section>
);
export const Cargando = () => <div role="status" className="flex items-center justify-center gap-2 p-10 text-tinta-suave"><Loader2 className="animate-spin" size={18} aria-hidden />Cargando…</div>;
export const Vacio = ({ texto, children }: { texto: string; children?: ReactNode }) => (
  <div className="flex flex-col items-center gap-3 p-8 text-center text-tinta-suave"><Inbox size={26} aria-hidden /><p>{texto}</p>{children}</div>
);
export const Alerta = ({ children }: { children: ReactNode }) => <div role="alert" className="flex items-start gap-2 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-red-800"><AlertCircle size={17} className="mt-0.5 shrink-0" aria-hidden /><div>{children}</div></div>;
export const Falla = ({ error, reintentar }: { error: unknown; reintentar?(): void }) => (
  <div className="flex flex-col items-center gap-3 p-8"><Alerta>{mensajeDe(error)}</Alerta>{reintentar && <Boton variante="secundario" onClick={reintentar}>Reintentar</Boton>}</div>
);
/** Muestra cargando, error o contenido según el estado de una consulta. */
export function Consulta<T>({ q, children }: { q: { data?: T; error: unknown; refetch(): unknown }; children(datos: T): ReactNode }) {
  if (q.data !== undefined) return <>{children(q.data)}</>;
  return q.error ? <Falla error={q.error} reintentar={() => void q.refetch()} /> : <Cargando />;
}

export interface Columna<T> { titulo: string; ver(f: T): ReactNode; derecha?: boolean }
interface PropsTabla<T> {
  q: { data?: { datos: T[]; total: number; pagina: number; porPagina: number }; error: unknown; refetch(): unknown; isPlaceholderData?: boolean };
  columnas: Columna<T>[]; vacio: string; alPaginar(p: number): void;
}
export function Tabla<T extends { id: number }>({ q, columnas, vacio, alPaginar }: PropsTabla<T>) {
  return (
    <div className="tarjeta overflow-hidden">
      <Consulta q={q}>{(d) => (d.datos.length === 0 && d.pagina === 1 ? <Vacio texto={vacio} /> : <>
        <div className={`overflow-x-auto ${q.isPlaceholderData ? 'opacity-60' : ''}`} tabIndex={0} role="region" aria-label="Tabla de resultados">
          <table className="w-full border-collapse">
            <thead><tr className="border-b border-borde bg-slate-50 text-left text-xs text-tinta-suave">
              {columnas.map((c) => <th key={c.titulo} scope="col" className={`whitespace-nowrap px-3 py-2 font-semibold ${c.derecha ? 'text-right' : ''}`}>{c.titulo}</th>)}
            </tr></thead>
            <tbody>{d.datos.map((f) => (
              <tr key={f.id} className="border-b border-slate-100 last:border-0 hover:bg-slate-50">
                {columnas.map((c) => <td key={c.titulo} className={`px-3 py-2 align-middle ${c.derecha ? 'text-right tabular-nums' : ''}`}>{c.ver(f)}</td>)}
              </tr>))}
            </tbody>
          </table>
        </div>
        <nav aria-label="Paginación" className="flex items-center justify-between gap-2 border-t border-borde px-3 py-2 text-tinta-suave">
          <span>{d.total} {d.total === 1 ? 'registro' : 'registros'}</span>
          <span className="flex items-center gap-1">
            <BotonIcono icono={ChevronLeft} titulo="Página anterior" disabled={d.pagina <= 1} onClick={() => alPaginar(d.pagina - 1)} />
            Página {d.pagina} de {Math.max(1, Math.ceil(d.total / d.porPagina))}
            <BotonIcono icono={ChevronRight} titulo="Página siguiente" disabled={d.pagina * d.porPagina >= d.total} onClick={() => alPaginar(d.pagina + 1)} />
          </span>
        </nav>
      </>)}</Consulta>
    </div>
  );
}

export function Modal({ titulo, alCerrar, children, ancho = 'max-w-lg' }: { titulo: string; alCerrar(): void; children: ReactNode; ancho?: string }) {
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();
  // showModal() mantiene el foco dentro del diálogo y lo devuelve al cerrar
  useEffect(() => { const d = ref.current!; if (!d.open) d.showModal(); return () => d.close(); }, []);
  return (
    <dialog ref={ref} aria-labelledby={id} onCancel={(e) => { e.preventDefault(); alCerrar(); }} className={`w-[calc(100%-1.5rem)] ${ancho} rounded-lg p-0 text-tinta shadow-xl`}>
      <div className="flex items-center justify-between border-b border-borde px-4 py-2"><h2 id={id}>{titulo}</h2><BotonIcono icono={X} titulo="Cerrar" onClick={alCerrar} /></div>
      <div className="p-4">{children}</div>
    </dialog>
  );
}
export function PieFormulario({ f, alCancelar, texto = 'Guardar' }: { f: { general: string; enviando: boolean }; alCancelar(): void; texto?: string }) {
  return (
    <div className="mt-4 space-y-3">
      {f.general && <Alerta>{f.general}</Alerta>}
      <div className="flex justify-end gap-2"><Boton variante="secundario" onClick={alCancelar} disabled={f.enviando}>Cancelar</Boton><Boton type="submit" cargando={f.enviando}>{texto}</Boton></div>
    </div>
  );
}

interface Confirmacion { titulo: string; texto: string; boton: string; accion(): Promise<unknown> }
const CtxAvisos = createContext<{ avisar(t: string): void; confirmar(c: Confirmacion): void }>(null!);
export const useAvisos = () => useContext(CtxAvisos);
export function ProveedorAvisos({ children }: { children: ReactNode }) {
  const [aviso, setAviso] = useState('');
  const [c, setC] = useState<Confirmacion | null>(null);
  const [estado, setEstado] = useState({ error: '', enviando: false });
  useEffect(() => { if (!aviso) return; const t = setTimeout(() => setAviso(''), 4000); return () => clearTimeout(t); }, [aviso]);
  const aceptar = async () => {
    setEstado({ error: '', enviando: true });
    try { await c!.accion(); setC(null); setEstado({ error: '', enviando: false }); } catch (e) { setEstado({ error: mensajeDe(e), enviando: false }); }
  };
  return (
    <CtxAvisos.Provider value={{ avisar: setAviso, confirmar: (x) => { setEstado({ error: '', enviando: false }); setC(x); } }}>
      {children}
      {c && <Modal titulo={c.titulo} alCerrar={() => setC(null)} ancho="max-w-md">
        <p>{c.texto}</p>{estado.error && <div className="mt-3"><Alerta>{estado.error}</Alerta></div>}
        <div className="mt-4 flex justify-end gap-2"><Boton variante="secundario" onClick={() => setC(null)}>Volver</Boton><Boton variante="peligro" cargando={estado.enviando} onClick={() => void aceptar()}>{c.boton}</Boton></div>
      </Modal>}
      <div role="status" aria-live="polite" className="fixed bottom-4 right-4 z-50">{aviso && <p className="rounded-md bg-marca-900 px-4 py-2.5 text-white shadow-lg">{aviso}</p>}</div>
    </CtxAvisos.Provider>
  );
}

/** Las imágenes son privadas: se piden con la sesión en vez de con una dirección pública. */
export function Imagen({ id, alt, className }: { id: string; alt: string; className?: string }) {
  const [url, setUrl] = useState('');
  const [error, setError] = useState(false);
  useEffect(() => {
    let u = '', vivo = true;
    api.archivo(`/api/archivos/${id}`).then((b) => { if (vivo) setUrl((u = URL.createObjectURL(b))); }, () => vivo && setError(true));
    return () => { vivo = false; if (u) URL.revokeObjectURL(u); };
  }, [id]);
  if (error) return <div className={`flex items-center justify-center bg-slate-100 text-xs text-tinta-suave ${className}`}>No disponible</div>;
  return url ? <a href={url} target="_blank" rel="noreferrer" title="Ver en tamaño completo"><img src={url} alt={alt} className={className} /></a> : <div className={`animate-pulse bg-slate-100 ${className}`} />;
}
export const Dato = ({ rotulo, children }: { rotulo: string; children: ReactNode }) => <div className="min-w-0"><dt className="text-xs text-tinta-suave">{rotulo}</dt><dd className="break-words">{children || '—'}</dd></div>;
