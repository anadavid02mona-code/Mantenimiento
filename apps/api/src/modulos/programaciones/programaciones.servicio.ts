import { aISO, deISO, diasEntre, hoyColombia, siguienteFecha, sumarDias, type programacionEditarEsquema, type programacionEsquema } from '@mantenimiento/shared';
import { randomUUID } from 'node:crypto';
import type { z } from 'zod';
import { auditar } from '../../nucleo/auditar';
import type { UsuarioSesion } from '../../nucleo/autenticacion';
import { conflicto, invalido, noEncontrado } from '../../nucleo/errores';
import { prisma, type Db } from '../../nucleo/prisma';
import { crearOrden } from '../ordenes/ordenes.servicio';
import * as repo from './programaciones.repositorio';

export { listar } from './programaciones.repositorio';

async function validarTecnico(id: number | null, db: Db) {
  if (id && !(await db.usuario.count({ where: { id, activo: true, rol: 'TECNICO' } }))) throw invalido('Revise los datos ingresados', { tecnicoId: 'Seleccione un técnico activo' });
}
function validarFecha(f: string) {
  if (f < aISO(hoyColombia())) throw invalido('Revise los datos ingresados', { proximaFecha: 'No puede ser una fecha pasada' });
}

/** Programa un equipo, un área o una sede completa (una programación por equipo, unidas por `grupo`). */
export async function crear(u: UsuarioSesion, { alcance, equipoId, areaId, sedeId, ...d }: z.output<typeof programacionEsquema>) {
  validarFecha(d.proximaFecha);
  const r = await prisma.$transaction(async (tx) => {
    await validarTecnico(d.tecnicoId, tx);
    const donde = alcance === 'EQUIPO' ? { id: equipoId! } : alcance === 'AREA' ? { areaId: areaId! } : { area: { sedeId: sedeId! } };
    const equipos = await repo.equiposDelAlcance(donde, d.nombre, tx);
    if (!equipos.length) throw conflicto('No hay equipos activos por programar: ya tienen este mantenimiento o el alcance está vacío');
    const proximaFecha = deISO(d.proximaFecha);
    const creadas = await repo.crearVarias(equipos.map((e) => ({ ...d, equipoId: e.id, proximaFecha, diaAncla: proximaFecha.getUTCDate(), grupo: null as string | null })), tx);
    if (creadas.length > 1) await tx.programacion.updateMany({ where: { id: { in: creadas.map((c) => c.id) } }, data: { grupo: randomUUID() } });
    await auditar(u.id, 'CREAR', 'programacion', creadas[0]!.id, { nombre: d.nombre, alcance, equipos: creadas.length }, tx);
    return { creadas: creadas.length };
  });
  await generarPreventivos();
  return r;
}

export async function actualizar(u: UsuarioSesion, id: number, d: z.output<typeof programacionEditarEsquema>) {
  const antes = await repo.obtener(id);
  if (!antes) throw noEncontrado('Programación');
  const proximaFecha = deISO(d.proximaFecha);
  const cambiaFecha = proximaFecha.getTime() !== antes.proximaFecha.getTime();
  if (cambiaFecha) validarFecha(d.proximaFecha);
  if (d.activa && antes.equipo.estado === 'DADO_DE_BAJA') throw conflicto('El equipo está dado de baja');
  await prisma.$transaction(async (tx) => {
    await validarTecnico(d.tecnicoId, tx);
    await repo.actualizar(id, { ...d, proximaFecha, ...(cambiaFecha && { diaAncla: proximaFecha.getUTCDate() }) }, tx);
    await auditar(u.id, 'ACTUALIZAR', 'programacion', id, { nombre: d.nombre, activa: d.activa, proximaFecha: d.proximaFecha }, tx);
  });
  if (d.activa) await generarPreventivos();
  return (await repo.obtener(id))!;
}

/**
 * Crea las órdenes de los preventivos que ya entraron en su ventana de anticipación.
 * Se puede ejecutar cuantas veces se quiera: cada ciclo genera una sola orden,
 * porque la fila se bloquea y la base exige que (programación, fecha) sea único.
 */
export async function generarPreventivos(hoy = hoyColombia()) {
  let generadas = 0;
  for (const { id } of await repo.activas()) {
    try {
      generadas += await prisma.$transaction(async (tx) => {
        const p = await repo.tomar(id, tx);
        if (!p) return 0;
        const siguiente = (f: Date) => siguienteFecha(f, p.frecuenciaValor, p.frecuenciaUnidad, p.diaAncla);
        // La anticipación nunca supera el ciclo: un mantenimiento diario no genera una semana de golpe.
        const anticipacion = Math.min(p.anticipacionDias, diasEntre(p.proximaFecha, siguiente(p.proximaFecha)) - 1);
        if (sumarDias(p.proximaFecha, -anticipacion) > hoy) return 0;

        let creada = 0;
        if (!(await repo.yaGenerada(p.id, p.proximaFecha, tx))) {
          const tecnicoId = p.tecnico?.activo && p.tecnico.rol === 'TECNICO' ? p.tecnicoId : null;
          await crearOrden(tx, null, {
            tipo: 'PREVENTIVO', prioridad: 'MEDIA', titulo: p.nombre, descripcion: p.descripcion, equipoId: p.equipoId, tecnicoId, plantillaId: p.plantillaId, fechaLimite: aISO(p.proximaFecha),
          }, { programacionId: p.id, fechaProgramada: p.proximaFecha });
          creada = 1;
        }
        // Si el servidor estuvo apagado varios ciclos, queda una orden atrasada y no una por cada ciclo perdido.
        let proxima = siguiente(p.proximaFecha);
        while (proxima <= hoy) proxima = siguiente(proxima);
        await repo.actualizar(p.id, { proximaFecha: proxima }, tx);
        return creada;
      });
    } catch (e) {
      console.error(`No se pudo generar el preventivo ${id}:`, (e as Error).message); // los demás continúan
    }
  }
  return generadas;
}
