import cookieParser from 'cookie-parser';
import cors from 'cors';
import express, { type ErrorRequestHandler } from 'express';
import helmet from 'helmet';
import multer from 'multer';
import { getAbsoluteFSPath } from 'swagger-ui-dist';
import { config } from './config';
import archivos from './modulos/archivos/archivos.rutas';
import auditoria from './modulos/auditoria/auditoria.rutas';
import auth from './modulos/auth/auth.rutas';
import catalogos from './modulos/catalogos/catalogos.rutas';
import checklists from './modulos/checklists/checklists.rutas';
import equipos from './modulos/equipos/equipos.rutas';
import notificaciones from './modulos/notificaciones/notificaciones.rutas';
import ordenes from './modulos/ordenes/ordenes.rutas';
import programaciones from './modulos/programaciones/programaciones.rutas';
import reportes from './modulos/reportes/reportes.rutas';
import repuestos from './modulos/repuestos/repuestos.rutas';
import solicitudes from './modulos/solicitudes/solicitudes.rutas';
import usuarios from './modulos/usuarios/usuarios.rutas';
import { ErrorApp } from './nucleo/errores';
import { documentoOpenApi } from './nucleo/openapi';
import { Prisma, prisma } from './nucleo/prisma';

export const app = express();
app.set('trust proxy', config.PROXIES);
app.disable('x-powered-by');
app.use(helmet({ crossOriginResourcePolicy: { policy: 'same-site' } }));
app.use(cors({ origin: config.origenes, credentials: true, exposedHeaders: ['Content-Disposition'] }));
app.use(express.json({ limit: '1mb' }));
app.use(cookieParser());

app.get('/api/salud', async (_req, res) => {
  await prisma.$queryRaw`SELECT 1`;
  res.json({ estado: 'ok' });
});
for (const m of [auth, usuarios, catalogos, equipos, ordenes, checklists, programaciones, solicitudes, repuestos, notificaciones, reportes, auditoria, archivos]) app.use(m.base, m.router);

app.get('/api/openapi.json', (_req, res) => { res.json(documentoOpenApi(config.URL_WEB)); });
app.get('/api/docs/swagger-initializer.js', (_req, res) => {
  res.type('js').send("window.onload = () => { window.ui = SwaggerUIBundle({ url: '/api/openapi.json', dom_id: '#swagger-ui', presets: [SwaggerUIBundle.presets.apis] }); };");
});
app.use('/api/docs', express.static(getAbsoluteFSPath()));
app.use('/api', () => { throw new ErrorApp(404, 'NO_ENCONTRADO', 'Ruta no encontrada'); });

const CAMPOS: Record<string, string> = { correo: 'Ese correo ya está registrado', codigo: 'Ese código ya existe', serial: 'Ese serial ya existe', nombre: 'Ese nombre ya existe' };

/** Traduce cualquier error a { codigo, mensaje, campos }. Los inesperados se registran y no se muestran. */
const manejarErrores: ErrorRequestHandler = (err, req, res, _next) => {
  let e = err;
  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    if (err.code === 'P2002') {
      const objetivo = String((err.meta?.target as string[] | undefined) ?? '');
      const campo = Object.keys(CAMPOS).find((c) => objetivo.includes(c));
      e = new ErrorApp(409, 'DUPLICADO', campo ? CAMPOS[campo]! : 'Ya existe un registro igual', campo ? { [campo]: CAMPOS[campo]! } : undefined);
    } else if (err.code === 'P2003') e = new ErrorApp(409, 'EN_USO', req.method === 'DELETE' ? 'No se puede eliminar porque tiene registros asociados' : 'Una de las opciones seleccionadas no existe');
    else if (err.code === 'P2025') e = new ErrorApp(404, 'NO_ENCONTRADO', 'El registro no existe');
  } else if (err instanceof multer.MulterError) {
    e = new ErrorApp(413, 'ARCHIVO_NO_VALIDO', err.code === 'LIMIT_FILE_SIZE' ? 'La imagen supera los 5 MB' : 'Archivo no válido');
  } else if (err?.type === 'entity.too.large') e = new ErrorApp(413, 'MUY_GRANDE', 'Los datos enviados son demasiado grandes');
  else if (err?.type === 'entity.parse.failed') e = new ErrorApp(400, 'JSON_NO_VALIDO', 'El cuerpo de la petición no es JSON válido');
  if (!(e instanceof ErrorApp)) {
    console.error(`${req.method} ${req.path}`, err);
    e = new ErrorApp(500, 'ERROR_INTERNO', 'Ocurrió un error inesperado. Intente de nuevo.');
  }
  if (res.headersSent) { res.end(); return; }
  res.status(e.estado).json({ codigo: e.codigo, mensaje: e.message, campos: e.campos });
};
app.use(manejarErrores);
