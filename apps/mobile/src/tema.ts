/** Mismos colores que apps/web/tailwind.config.js. */
export const c = {
  marca: '#1f4e79', marcaOscura: '#12304b', marcaSuave: '#eef4fa', tinta: '#1b232b', suave: '#5b6673', borde: '#d8dee5', fondo: '#f4f6f8', blanco: '#ffffff',
  rojo: '#b91c1c', rojoSuave: '#fef2f2', verde: '#166534', verdeSuave: '#f0fdf4', ambar: '#78350f', ambarSuave: '#fffbeb', gris: '#f1f5f9',
};
type Tono = [fondo: string, texto: string];
const azul: Tono = [c.marcaSuave, '#193f62'], verde: Tono = [c.verdeSuave, c.verde], ambar: Tono = [c.ambarSuave, c.ambar], rojo: Tono = [c.rojoSuave, c.rojo], gris: Tono = [c.gris, '#334155'];
const TONOS: Record<string, Tono> = {
  OPERATIVO: verde, FINALIZADA: verde, EN_MANTENIMIENTO: ambar, EN_ESPERA_REPUESTO: ambar, PENDIENTE: ambar, ALTA: ambar, FUERA_DE_SERVICIO: rojo, CRITICA: rojo, VENCIDA: rojo,
  ASIGNADA: azul, EN_PROCESO: azul, PREVENTIVO: azul, MEDIA: azul,
};
export const tono = (valor: string): Tono => TONOS[valor] ?? gris;
