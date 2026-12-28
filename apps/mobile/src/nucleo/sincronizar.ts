import { ErrorApi } from '@mantenimiento/shared';
import type { Operacion } from './cola';

export interface Dependencias {
  leerCola(): Operacion[];
  enviar(op: Operacion): Promise<void>;
  quitar(op: Operacion): void;
  marcarError(id: string, mensaje: string): void;
}
/**
 * Envía los cambios en el mismo orden en que se hicieron.
 * - Sin conexión, sesión vencida o servidor ocupado: se detiene y lo intenta después.
 * - La API rechaza un cambio (por ejemplo, ya no hay existencias): se marca para que el técnico decida,
 *   y los siguientes de esa misma orden esperan, porque dependen de él. Las demás órdenes continúan.
 * Repetir un envío es seguro: cada operación viaja con su id como Idempotency-Key.
 */
export async function enviarCola(d: Dependencias): Promise<'completa' | 'pausada'> {
  const intentadas = new Set<string>();
  for (;;) {
    const cola = d.leerCola(); // se relee en cada vuelta: el técnico puede seguir trabajando mientras se envía
    const detenidas = new Set(cola.filter((o) => o.error).map((o) => o.ordenId));
    const op = cola.find((o) => !detenidas.has(o.ordenId) && !intentadas.has(o.id));
    if (!op) return 'completa';
    intentadas.add(op.id);
    try {
      await d.enviar(op);
      d.quitar(op);
    } catch (e) {
      const definitivo = e instanceof ErrorApi && e.estado >= 400 && e.estado < 500 && ![401, 408, 425, 429].includes(e.estado);
      if (!definitivo) return 'pausada';
      d.marcarError(op.id, e.message);
    }
  }
}
