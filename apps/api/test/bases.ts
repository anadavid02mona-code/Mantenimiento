/** Cada proceso de pruebas usa su propia base, para que las suites corran a la vez sin pisarse. */
export const PROCESOS = 3;
const base = process.env.TEST_DATABASE_URL ?? 'postgresql://postgres@127.0.0.1:5433/mantenimiento_test';
export function urlDePruebas(n: number | string) {
  const url = new URL(base);
  if (!url.pathname.endsWith('_test')) throw new Error('Las pruebas borran datos: use una base terminada en _test');
  url.pathname = `${url.pathname.slice(0, -5)}_${n}_test`;
  return url.toString();
}
