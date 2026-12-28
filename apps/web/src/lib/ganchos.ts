import { ErrorApi, erroresPorCampo } from '@mantenimiento/shared';
import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router';
import type { z } from 'zod';
import { mensajeDe, refrescar } from './api';

/** Filtros guardados en la dirección: se pueden compartir y el botón Atrás funciona. */
export function useFiltros() {
  const [params, setParams] = useSearchParams();
  const poner = useCallback((cambios: Record<string, string | number | undefined>) => setParams((p) => {
    const n = new URLSearchParams(p);
    if (!('pagina' in cambios)) n.delete('pagina');
    for (const [k, v] of Object.entries(cambios)) if (v === undefined || v === '') n.delete(k); else n.set(k, String(v));
    return n;
  }, { replace: true }), [setParams]);
  return { filtros: Object.fromEntries(params) as Record<string, string | undefined>, poner };
}

export function useRetraso<T>(valor: T, ms = 300) {
  const [v, setV] = useState(valor);
  useEffect(() => { const t = setTimeout(() => setV(valor), ms); return () => clearTimeout(t); }, [valor, ms]);
  return v;
}

/** Formulario validado con el mismo esquema que usa la API; también muestra los errores que ella devuelva. */
export function useFormulario<E extends z.ZodType>(esquema: E, inicial: Record<string, unknown>) {
  const [valores, setValores] = useState(inicial);
  const [errores, setErrores] = useState<Record<string, string>>({});
  const [general, setGeneral] = useState('');
  const [enviando, setEnviando] = useState(false);

  const poner = (k: string, v: unknown) => {
    setValores((x) => ({ ...x, [k]: v }));
    setErrores(({ [k]: _quitado, ...resto }) => resto);
  };
  const campo = (k: string) => ({
    value: (valores[k] ?? '') as string | number, error: errores[k],
    onChange: (e: { target: { value: string } }) => poner(k, e.target.value),
  });
  const enviar = (accion: (datos: z.output<E>) => Promise<unknown>) => async (e?: { preventDefault(): void }) => {
    e?.preventDefault();
    if (enviando) return;
    const r = esquema.safeParse(valores);
    setGeneral('');
    if (!r.success) {
      setErrores(erroresPorCampo(r.error));
      setGeneral('Revise los campos marcados');
      return;
    }
    setErrores({});
    setEnviando(true);
    try {
      await accion(r.data);
      await refrescar();
    } catch (x) {
      if (x instanceof ErrorApi) setErrores(x.campos);
      setGeneral(mensajeDe(x));
    } finally {
      setEnviando(false);
    }
  };
  return { valores, poner, campo, errores, general, enviando, enviar };
}
