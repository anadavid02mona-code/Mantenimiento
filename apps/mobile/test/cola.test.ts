import { ErrorApi, type OrdenDetalle } from '@mantenimiento/shared';
import { describe, expect, it } from 'vitest';
import { conPendientes, type Operacion } from '../src/nucleo/cola';
import { enviarCola } from '../src/nucleo/sincronizar';

const op = (id: string, ordenId: number, resto: object = { tipo: 'actividad', datos: { descripcion: id, minutos: 5 } }) => ({ id, ordenId, creadaEn: '2027-01-01T00:00:00Z', ...resto }) as Operacion;
function simular(cola: Operacion[], enviar: (o: Operacion) => void) {
  const enviadas: string[] = [];
  return { enviadas, d: {
    leerCola: () => [...cola], enviar: async (o: Operacion) => { enviar(o); enviadas.push(o.id); },
    quitar: (o: Operacion) => { cola.splice(cola.findIndex((x) => x.id === o.id), 1); },
    marcarError: (id: string, error: string) => { const i = cola.findIndex((x) => x.id === id); cola[i] = { ...cola[i]!, error }; },
  } };
}

describe('envío de la cola', () => {
  it('respeta el orden y vacía la cola', async () => {
    const cola = [op('a', 1), op('b', 2), op('c', 1)];
    const s = simular(cola, () => undefined);
    expect(await enviarCola(s.d)).toBe('completa');
    expect(s.enviadas).toEqual(['a', 'b', 'c']);
    expect(cola).toEqual([]);
  });
  it.each([0, 401, 425, 429, 503])('con error %i se detiene sin perder nada', async (estado) => {
    const cola = [op('a', 1), op('b', 2)];
    const s = simular(cola, () => { throw new ErrorApi(estado, 'X', 'x'); });
    expect(await enviarCola(s.d)).toBe('pausada');
    expect(cola.map((o) => [o.id, o.error])).toEqual([['a', undefined], ['b', undefined]]);
  });
  it('un rechazo detiene solo la orden afectada', async () => {
    const cola = [op('a', 1), op('b', 1), op('c', 2)];
    const s = simular(cola, (o) => { if (o.id === 'a') throw new ErrorApi(409, 'CONFLICTO', 'No hay existencias'); });
    expect(await enviarCola(s.d)).toBe('completa');
    expect(s.enviadas).toEqual(['c']);
    expect(cola.map((o) => [o.id, o.error])).toEqual([['a', 'No hay existencias'], ['b', undefined]]);
  });
  it('envía lo que se agrega mientras sincroniza', async () => {
    const cola = [op('a', 1)];
    const s = simular(cola, (o) => { if (o.id === 'a') cola.push(op('b', 1)); });
    await enviarCola(s.d);
    expect(s.enviadas).toEqual(['a', 'b']);
  });
});

it('la orden se ve como quedará, sin alterar lo recibido de la API', () => {
  const orden = {
    id: 1, estado: 'ASIGNADA', diagnostico: null, historial: [], actividades: [{ id: 9, descripcion: 'Previa' }], repuestos: [], tecnico: { id: 1, nombre: 'T' },
    checklist: { nombre: 'L', items: [{ itemId: 3, texto: 'P', obligatorio: true, cumple: null, observacion: null }] }, permisos: { estados: [], editarTrabajo: false, firmar: false, asignar: false },
  } as unknown as OrdenDetalle;
  const copia = structuredClone(orden);
  const repuesto = { tipo: 'repuesto', datos: { repuestoId: 5, cantidad: 2, nombre: 'SSD', codigo: 'S', unidad: 'unidad', costoUnitario: 100 } };
  const r = conPendientes(orden, [
    op('1', 1, { tipo: 'estado', datos: { estado: 'EN_PROCESO' } }), op('2', 1, { tipo: 'trabajo', datos: { diagnostico: 'Polvo', costoManoObra: 10 } }), op('3', 1), op('4', 1, { tipo: 'quitarActividad', datos: { actividadId: 9 } }),
    op('5', 1, { tipo: 'checklist', datos: { respuestas: [{ itemId: 3, cumple: true, observacion: null }] } }), op('6', 1, repuesto), op('7', 1, repuesto), op('8', 2),
  ]);
  expect(r).toMatchObject({ estado: 'EN_PROCESO', diagnostico: 'Polvo', pendientes: 7, permisos: { editarTrabajo: true } });
  expect(r.permisos.estados).toEqual(['EN_ESPERA_REPUESTO', 'FINALIZADA']);
  expect(r.actividades.map((a) => a.descripcion)).toEqual(['3']);
  expect(r.checklist!.items[0]!.cumple).toBe(true);
  expect(r.repuestos).toMatchObject([{ cantidad: 4, costo: 400 }]);
  expect(orden).toEqual(copia);
});
