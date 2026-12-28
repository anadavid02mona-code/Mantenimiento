import { app } from './app';
import { config } from './config';
import { avisarVencimientos } from './modulos/notificaciones/notificaciones.servicio';
import { generarPreventivos } from './modulos/programaciones/programaciones.servicio';
import { prisma } from './nucleo/prisma';

const HORA = 3_600_000;

/** Tareas de cada hora. Son repetibles sin efectos dobles, así que un reinicio no causa problemas. */
async function tareas() {
  try {
    const n = await generarPreventivos();
    if (n) console.info(`Preventivos generados: ${n}`);
    await avisarVencimientos();
    await prisma.sesion.deleteMany({ where: { expiraEn: { lt: new Date() } } });
    await prisma.peticionIdempotente.deleteMany({ where: { creadaEn: { lt: new Date(Date.now() - 30 * 24 * HORA) } } });
  } catch (e) {
    console.error('Error en las tareas programadas:', e);
  }
}

const servidor = app.listen(config.PORT, config.HOST, () => console.info(`API en http://localhost:${config.PORT} (documentación en /api/docs)`));
void tareas();
const reloj = setInterval(tareas, HORA);

for (const senal of ['SIGINT', 'SIGTERM'] as const) {
  process.on(senal, () => {
    clearInterval(reloj);
    servidor.close(() => void prisma.$disconnect().then(() => process.exit(0)));
  });
}
