import { consulta, type Equipo, type Pagina } from '@mantenimiento/shared';
import { useQuery } from '@tanstack/react-query';
import { useId, useState } from 'react';
import { api } from '../lib/api';
import { useRetraso } from '../lib/ganchos';

/** Selector de equipo con búsqueda en el servidor; se maneja con flechas, Enter y Escape. */
export function BuscadorEquipo({ alElegir, error, inicial = '' }: { alElegir(id: number | ''): void; error?: string; inicial?: string }) {
  const id = useId();
  const [texto, setTexto] = useState(inicial);
  const [abierto, setAbierto] = useState(false);
  const [activo, setActivo] = useState(0);
  const buscar = useRetraso(texto);
  const q = useQuery({ queryKey: ['equipos', 'buscador', buscar], enabled: abierto, queryFn: () => api.obtener<Pagina<Equipo>>(`/api/equipos${consulta({ buscar, porPagina: 8 })}`) });
  const lista = q.data?.datos.filter((e) => e.estado !== 'DADO_DE_BAJA') ?? [];
  const elegir = (e: Equipo) => { setTexto(`${e.codigo} · ${e.marca} ${e.modelo}`); setAbierto(false); alElegir(e.id); };
  return (
    <div className="relative">
      <label htmlFor={id} className="mb-1 block font-medium">Equipo<span className="text-red-700" aria-hidden> *</span></label>
      <input id={id} className="control" value={texto} placeholder="Código, serial, marca o responsable" autoComplete="off" role="combobox"
        aria-expanded={abierto} aria-controls={`${id}-l`} aria-autocomplete="list" aria-invalid={!!error} aria-required aria-activedescendant={abierto && lista[activo] ? `${id}-${activo}` : undefined}
        onFocus={() => setAbierto(true)} onBlur={() => setTimeout(() => setAbierto(false), 150)}
        onChange={(e) => { setTexto(e.target.value); setAbierto(true); setActivo(0); alElegir(''); }}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown') { e.preventDefault(); setAbierto(true); setActivo((a) => Math.min(a + 1, lista.length - 1)); }
          if (e.key === 'ArrowUp') { e.preventDefault(); setActivo((a) => Math.max(a - 1, 0)); }
          if (e.key === 'Enter' && abierto && lista[activo]) { e.preventDefault(); elegir(lista[activo]); }
          if (e.key === 'Escape' && abierto) { e.preventDefault(); e.stopPropagation(); setAbierto(false); }
        }} />
      {error && <p className="mt-1 text-xs text-red-700">{error}</p>}
      {abierto && (
        <ul id={`${id}-l`} role="listbox" className="absolute z-20 mt-1 max-h-60 w-full overflow-auto rounded-md border border-borde bg-white py-1 shadow-lg">
          {q.isLoading ? <li className="px-3 py-2 text-tinta-suave">Buscando…</li> : !lista.length ? <li className="px-3 py-2 text-tinta-suave">{q.error ? 'No se pudo buscar' : 'Sin resultados'}</li>
            : lista.map((e, i) => (
              <li key={e.id} id={`${id}-${i}`} role="option" aria-selected={i === activo} onMouseDown={(x) => { x.preventDefault(); elegir(e); }} onMouseEnter={() => setActivo(i)} className={`cursor-pointer px-3 py-2 ${i === activo ? 'bg-marca-50' : ''}`}>
                <span className="font-medium">{e.codigo}</span> · {e.marca} {e.modelo}<span className="block text-xs text-tinta-suave">{e.area.sede.nombre} / {e.area.nombre} · Serial {e.serial}</span>
              </li>))}
        </ul>
      )}
    </div>
  );
}
