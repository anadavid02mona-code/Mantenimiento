import type { Archivo } from '@mantenimiento/shared';
import { ImagePlus, Trash2 } from 'lucide-react';
import { useRef, useState } from 'react';
import { api, mensajeDe, refrescar } from '../lib/api';
import { prepararImagen } from '../lib/imagen';
import { Alerta, Boton, BotonIcono, Imagen, useAvisos } from './ui';

/** Galería con carga y borrado; `ruta` es la colección en la API. */
export function Fotos({ ruta, fotos, editable, vacio }: { ruta: string; fotos: Archivo[]; editable: boolean; vacio: string }) {
  const entrada = useRef<HTMLInputElement>(null);
  const [subiendo, setSubiendo] = useState(false);
  const [error, setError] = useState('');
  const { confirmar } = useAvisos();
  const subir = async (archivos: FileList | null) => {
    setSubiendo(true);
    setError('');
    try { for (const a of archivos ?? []) await api.crear(ruta, await prepararImagen(a)); } catch (e) { setError(mensajeDe(e)); }
    await refrescar();
    setSubiendo(false);
    if (entrada.current) entrada.current.value = '';
  };
  return (
    <div className="space-y-3">
      {fotos.length ? <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">{fotos.map((a, i) => (
        <li key={a.id} className="relative"><Imagen id={a.id} alt={`Foto ${i + 1}: ${a.nombre}`} className="h-32 w-full rounded-md border border-borde object-cover" />
          {editable && <span className="absolute right-1 top-1 rounded-md bg-white shadow"><BotonIcono icono={Trash2} titulo={`Quitar foto ${i + 1}`} onClick={() => confirmar({ titulo: 'Quitar foto', texto: 'La foto se borrará y no se podrá recuperar.', boton: 'Quitar', accion: async () => { await api.eliminar(`${ruta}/${a.id}`); await refrescar(); } })} /></span>}
        </li>))}</ul> : <p className="text-tinta-suave">{vacio}</p>}
      {error && <Alerta>{error}</Alerta>}
      {editable && <><input ref={entrada} type="file" accept="image/*" multiple hidden onChange={(e) => void subir(e.target.files)} /><Boton variante="secundario" icono={ImagePlus} cargando={subiendo} onClick={() => entrada.current?.click()}>Agregar fotos</Boton></>}
    </div>
  );
}
