import { deteccionEsquema } from '@mantenimiento/shared';
import { describe, expect, it } from 'vitest';
import { interpretar } from '../src/principal/deteccion';

const base = { fabricante: 'Dell Inc.', modelo: 'Latitude  3420', serial: ' ABC123 ', cpu: '11th Gen Intel(R) Core(TM) i7-1165G7 @ 2.80GHz', memoria: 17179869184, discos: [512110190592], sistema: 'Microsoft Windows 11 Pro' };
describe('lectura del computador', () => {
  it('limpia los datos y los deja como los espera la API', () => {
    const d = interpretar(base);
    expect(d).toEqual({ serial: 'ABC123', marca: 'Dell', modelo: 'Latitude 3420', cpu: '11th Gen Intel Core i7-1165G7 @ 2.80GHz', ramGb: 16, discoGb: 512, sistemaOperativo: 'Windows 11 Pro' });
    expect(deteccionEsquema.safeParse(d).success).toBe(true);
  });
  it('no acepta seriales de relleno: usa la placa y luego el identificador del equipo', () => {
    expect(interpretar({ ...base, serial: 'To be filled by O.E.M.', serialPlaca: 'PL-9' }).serial).toBe('PL-9');
    expect(interpretar({ ...base, serial: 'Default string', serialPlaca: '0', uuid: '4C4C4544-0038' }).serial).toBe('4C4C4544-0038');
    expect(() => interpretar({ ...base, serial: 'System Serial Number', uuid: 'FFFFFFFF-FFFF-FFFF-FFFF-FFFFFFFFFFFF' })).toThrow(/número de serie/);
  });
  it('suma los discos internos y tolera datos ausentes', () => {
    expect(interpretar({ ...base, discos: [256e9, 1000e9] }).discoGb).toBe(1256);
    expect(interpretar({ serial: 'X1' })).toMatchObject({ marca: 'Sin marca', modelo: 'Sin modelo', cpu: null, ramGb: null, discoGb: null });
  });
});
