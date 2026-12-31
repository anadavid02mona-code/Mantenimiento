import { consulta, deteccionEsquema, type Area, type Equipo, type TipoEquipo } from '@mantenimiento/shared';
import { useQuery } from '@tanstack/react-query';
import { ArrowRight, MonitorCheck, ScanSearch } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';
import { Alerta, Boton, Dato, Encabezado, Entrada, Insignia, Selector, Tarjeta, useAvisos } from '@web/componentes/ui';
import { useFormulario } from '@web/lib/ganchos';
import { useSesion } from '@web/lib/sesion';
import type { Deteccion } from '../principal/deteccion';
import { api, mensajeDe } from './api';

const CAMPOS: [keyof Deteccion, string, string?][] = [['marca', 'Marca'], ['modelo', 'Modelo'], ['cpu', 'Procesador'], ['ramGb', 'RAM', 'GB'], ['discoGb', 'Disco', 'GB'], ['sistemaOperativo', 'Sistema operativo']];
const ver = (v: string | number | null | undefined, unidad?: string) => (v === null || v === undefined ? '—' : `${v}${unidad ? ` ${unidad}` : ''}`);

/** Función propia del escritorio: lee las características de este computador y las registra en el inventario. */
export function EsteComputador() {
  const { usuario } = useSesion();
  const [estado, setEstado] = useState<{ d: Deteccion; equipo: Equipo | null } | null>(null);
  const [leyendo, setLeyendo] = useState(false);
  const [error, setError] = useState('');
  const permitido = usuario.rol !== 'USUARIO';
  const detectar = async () => {
    setLeyendo(true);
    setError('');
    try {
      const d = await api.detectar();
      setEstado({ d, ...(await api.obtener<{ equipo: Equipo | null }>(`/api/equipos/por-serial${consulta({ serial: d.serial })}`)) });
    } catch (e) { setError(mensajeDe(e)); }
    setLeyendo(false);
  };
  return <>
    <Encabezado titulo="Este computador" detalle="Registre o actualice este equipo sin escribir sus características">{estado && <Boton variante="secundario" icono={ScanSearch} cargando={leyendo} onClick={() => void detectar()}>Detectar de nuevo</Boton>}</Encabezado>
    {error && <div className="mb-4"><Alerta>{error}</Alerta></div>}
    {!permitido ? <Tarjeta><p>Solo los técnicos, supervisores y administradores pueden registrar equipos. Usted puede <Link to="/solicitudes?nueva=1" className="enlace">reportar una falla</Link>.</p></Tarjeta>
      : !estado ? <Tarjeta className="mx-auto max-w-xl text-center"><MonitorCheck size={40} className="mx-auto mb-3 text-marca-600" aria-hidden /><h2>¿Permite leer las características de este computador?</h2>
        <p className="mb-2 mt-2">Se consultarán la marca, el modelo, el número de serie, el procesador, la memoria, el disco y el sistema operativo.</p><p className="mb-4 text-tinta-suave">No se leen archivos ni programas, y nada se envía hasta que usted lo confirme. Solo se busca si el número de serie ya está registrado.</p>
        <Boton icono={ScanSearch} cargando={leyendo} onClick={() => void detectar()}>Permitir y detectar</Boton></Tarjeta>
        : <Resultado key={`${estado.d.serial}-${estado.equipo?.id}`} {...estado} alGuardar={(equipo) => setEstado({ d: estado.d, equipo })} />}
  </>;
}

function Resultado({ d, equipo, alGuardar }: { d: Deteccion; equipo: Equipo | null; alGuardar(e: Equipo): void }) {
  const f = useFormulario(deteccionEsquema, { ...d });
  const { avisar } = useAvisos();
  const tipos = useQuery({ queryKey: ['tipos'], queryFn: () => api.obtener<TipoEquipo[]>('/api/tipos-equipo'), enabled: !equipo });
  const areas = useQuery({ queryKey: ['areas'], queryFn: () => api.obtener<Area[]>('/api/areas'), enabled: !equipo });
  const cambios = equipo ? CAMPOS.filter(([k]) => (equipo[k as keyof Equipo] ?? null) !== d[k]) : [];
  const guardar = f.enviar(async (datos) => { const r = await api.crear<{ creado: boolean; equipo: Equipo }>('/api/equipos/detectado', datos); avisar(r.creado ? `${r.equipo.codigo} registrado` : `${r.equipo.codigo} actualizado`); alGuardar(r.equipo); });
  return <form noValidate onSubmit={guardar} className="grid items-start gap-4 lg:grid-cols-3">
    <Tarjeta titulo="Características detectadas" className="lg:col-span-2">
      <p className="mb-3">Serial: <strong>{d.serial}</strong></p>
      {equipo ? <table className="w-full text-left"><thead><tr className="border-b border-borde text-xs text-tinta-suave"><th className="py-2">Dato</th><th>En el inventario</th><th>Detectado ahora</th><th /></tr></thead><tbody>{CAMPOS.map(([k, t, u]) => { const cambia = cambios.some(([c]) => c === k); return <tr key={k} className="border-b border-slate-100"><th scope="row" className="py-2 font-normal text-tinta-suave">{t}</th><td>{ver(equipo[k as keyof Equipo] as string, u)}</td><td className={cambia ? 'font-semibold' : ''}>{ver(d[k], u)}</td><td>{cambia && <Insignia valor="ALTA" texto="Cambió" />}</td></tr>; })}</tbody></table>
        : <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3">{CAMPOS.map(([k, t, u]) => <Dato key={k} rotulo={t}>{ver(d[k], u)}</Dato>)}</dl>}
    </Tarjeta>
    <Tarjeta titulo={equipo ? 'Equipo registrado' : 'Registrar en el inventario'}>
      {equipo ? <div className="space-y-3"><p><span className="text-base font-semibold">{equipo.codigo}</span> <Insignia valor={equipo.estado} /><span className="block text-tinta-suave">{equipo.area.sede.nombre} / {equipo.area.nombre}</span></p>
        <p>{cambios.length ? `Hay ${cambios.length} ${cambios.length === 1 ? 'dato diferente' : 'datos diferentes'}.` : 'El inventario está al día con este computador.'}</p>{cambios.length > 0 && <Boton type="submit" cargando={f.enviando} className="w-full">Actualizar inventario</Boton>}
        <Link to={`/equipos/${equipo.id}`} className="enlace inline-flex items-center gap-1">Ver equipo y hoja de vida<ArrowRight size={15} aria-hidden /></Link></div>
        : <div className="space-y-3"><p className="text-tinta-suave">Este serial no está en el inventario. Complete los datos que no se pueden detectar.</p><Entrada rotulo="Código interno" required maxLength={30} {...f.campo('codigo')} /><Selector rotulo="Tipo" required opciones={tipos.data ?? []} {...f.campo('tipoId')} />
          <Selector rotulo="Área" required opciones={(areas.data ?? []).filter((a) => a.activo).map((a) => ({ id: a.id, nombre: `${a.sede.nombre} / ${a.nombre}` }))} {...f.campo('areaId')} /><Boton type="submit" cargando={f.enviando} className="w-full">Registrar equipo</Boton></div>}
      {f.general && <div className="mt-3"><Alerta>{f.general}</Alerta></div>}
    </Tarjeta>
  </form>;
}
