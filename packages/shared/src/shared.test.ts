import { describe, expect, it } from 'vitest';
import { ESTADOS_ORDEN, TRANSICIONES, aISO, deISO, equipoEsquema, hitoDeAviso, hoyColombia, puedeTransicionar, siguienteFecha, transicionesPermitidas } from './index';

const sig = (b: string, v: number, u: Parameters<typeof siguienteFecha>[2], ancla?: number) => aISO(siguienteFecha(deISO(b), v, u, ancla));

describe('siguienteFecha', () => {
  it('suma días, semanas, meses y años', () => {
    expect(sig('2026-10-02', 1, 'DIAS')).toBe('2026-10-03');
    expect(sig('2026-10-02', 2, 'SEMANAS')).toBe('2026-10-16');
    expect(sig('2026-10-02', 6, 'MESES')).toBe('2027-04-02');
    expect(sig('2026-10-02', 1, 'ANIOS')).toBe('2027-10-02');
  });
  it('no salta de mes cuando el día no existe y conserva el ancla', () => {
    expect(sig('2027-01-31', 1, 'MESES', 31)).toBe('2027-02-28');
    expect(sig('2027-02-28', 1, 'MESES', 31)).toBe('2027-03-31');
    expect(sig('2028-02-29', 1, 'ANIOS', 29)).toBe('2029-02-28');
  });
});

describe('avisos', () => {
  it('un ciclo de 180 días produce cuatro avisos previos, no uno diario', () => {
    const hitos = new Set(Array.from({ length: 181 }, (_, d) => hitoDeAviso(d)).filter(Boolean));
    expect([...hitos].sort()).toEqual(['D0', 'D1', 'D3', 'D7']);
  });
  it('lo vencido se recuerda por semana', () => {
    expect(hitoDeAviso(-1)).toBe('VENCIDO_S0');
    expect(hitoDeAviso(-7)).toBe('VENCIDO_S1');
  });
  it('usa el día de Colombia, no el de UTC', () => {
    expect(aISO(hoyColombia(Date.UTC(2026, 9, 2, 1, 0)))).toBe('2026-10-01');
  });
});

describe('estados de la orden', () => {
  it('sigue el flujo definido', () => {
    expect(puedeTransicionar('ASIGNADA', 'EN_PROCESO', 'TECNICO')).toBe(true);
    expect(puedeTransicionar('PENDIENTE', 'FINALIZADA', 'ADMINISTRADOR')).toBe(false);
    expect(puedeTransicionar('FINALIZADA', 'CERRADA', 'TECNICO')).toBe(false);
    expect(puedeTransicionar('FINALIZADA', 'CERRADA', 'SUPERVISOR')).toBe(true);
  });
  it('cerrada y cancelada son finales, y el usuario no cambia estados', () => {
    expect(TRANSICIONES.CERRADA).toEqual({});
    expect(TRANSICIONES.CANCELADA).toEqual({});
    for (const e of ESTADOS_ORDEN) expect(transicionesPermitidas(e, 'USUARIO')).toEqual([]);
  });
});

it('el equipo rechaza una garantía anterior a la compra', () => {
  const base = { codigo: 'pc-1', serial: 'S1', tipoId: 1, marca: 'X', modelo: 'Y', areaId: 1, fechaCompra: '2026-05-01' };
  expect(equipoEsquema.safeParse({ ...base, garantiaHasta: '2026-04-01' }).success).toBe(false);
  expect(equipoEsquema.parse({ ...base, garantiaHasta: '2027-04-01' }).codigo).toBe('PC-1');
});
