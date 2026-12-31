// Datos de demostración ficticios: 4 usuarios (uno por rol), 25 equipos y 40 órdenes repartidas en 7 meses.
// Solo se ejecuta sobre una base sin equipos. Las contraseñas son al azar y quedan en credenciales-demo.txt (fuera de Git).
import { hoyColombia, siguienteFecha, sumarDias } from '@mantenimiento/shared';
import type { EstadoOrden, Prioridad } from '@prisma/client';
import { randomBytes } from 'node:crypto';
import { writeFileSync } from 'node:fs';
import { hashClave } from '../src/modulos/auth/auth.servicio';
import { prisma } from '../src/nucleo/prisma';

if (await prisma.equipo.count()) {
  console.error('La base ya tiene equipos: no se cargan datos de demostración.');
  process.exit(1);
}
let semilla = 20261228;
const azar = () => { semilla = (semilla * 1103515245 + 12345) % 2147483648; return semilla / 2147483648; };
const entero = (a: number, b: number) => a + Math.floor(azar() * (b - a + 1));
const uno = <T>(l: readonly T[]) => l[entero(0, l.length - 1)]!;
const hoy = hoyColombia();
const HORA = 3_600_000;

const principal = await prisma.sede.create({ data: { nombre: 'Sede Principal', ciudad: 'Medellín', direccion: 'Calle 10 # 20-30' } });
const norte = await prisma.sede.create({ data: { nombre: 'Sede Norte', ciudad: 'Bello', direccion: 'Carrera 50 # 45-12' } });
const areas = await prisma.area.createManyAndReturn({ data: [
  { nombre: 'Contabilidad', sedeId: principal.id }, { nombre: 'Recursos Humanos', sedeId: principal.id }, { nombre: 'Sistemas', sedeId: principal.id },
  { nombre: 'Bodega', sedeId: norte.id }, { nombre: 'Ventas', sedeId: norte.id },
] });
const [portatil, escritorio, impresora, servidor] = await prisma.tipoEquipo.createManyAndReturn({ data: [{ nombre: 'Portátil' }, { nombre: 'Computador de escritorio' }, { nombre: 'Impresora' }, { nombre: 'Servidor' }] });

const cuentas = [
  { nombre: 'Laura Administradora', correo: 'admin@demo.local', rol: 'ADMINISTRADOR' as const, areaId: areas[2]!.id },
  { nombre: 'Sofía Supervisora', correo: 'supervisor@demo.local', rol: 'SUPERVISOR' as const, areaId: areas[2]!.id },
  { nombre: 'Carlos Técnico', correo: 'tecnico@demo.local', rol: 'TECNICO' as const, areaId: areas[2]!.id },
  { nombre: 'Marta Usuaria', correo: 'usuario@demo.local', rol: 'USUARIO' as const, areaId: areas[0]!.id },
];
const lineas: string[] = [];
const usuarios = [];
for (const c of cuentas) {
  const clave = `${randomBytes(9).toString('base64url')}7a`;
  usuarios.push(await prisma.usuario.create({ data: { ...c, claveHash: await hashClave(clave) } }));
  lineas.push(`${c.rol.padEnd(14)} ${c.correo.padEnd(22)} ${clave}`);
}
const [admin, supervisora, tecnico, usuaria] = usuarios;

const puntos = {
  [portatil!.id]: ['Limpieza externa y del teclado', 'Revisión del estado de la batería', 'Revisión de temperatura y ventilador', 'Actualización del sistema operativo', 'Análisis de antivirus', 'Revisión de salud del disco'],
  [escritorio!.id]: ['Limpieza interna del polvo', 'Revisión de cables y conectores', 'Cambio de pasta térmica si es necesario', 'Actualización del sistema operativo', 'Análisis de antivirus', 'Revisión de salud del disco'],
  [impresora!.id]: ['Limpieza de rodillos', 'Revisión del nivel de tinta o tóner', 'Impresión de página de prueba'],
  [servidor!.id]: ['Revisión de alertas del hardware', 'Verificación de copias de seguridad', 'Revisión de espacio en disco'],
};
const plantillas = new Map<number, { id: number; items: { id: number }[] }>();
for (const t of [portatil!, escritorio!, impresora!, servidor!]) {
  plantillas.set(t.id, await prisma.plantillaChecklist.create({
    data: { nombre: `Preventivo de ${t.nombre.toLowerCase()}`, tipoEquipoId: t.id, items: { create: puntos[t.id]!.map((texto, posicion) => ({ texto, posicion })) } }, include: { items: true },
  }));
}

type Modelo = readonly [string, string, string, number, number];
const modelos: Record<'portatil' | 'escritorio', readonly Modelo[]> = {
  portatil: [['Lenovo', 'ThinkPad E14', 'Intel Core i5-1235U', 16, 512], ['HP', 'ProBook 440 G9', 'Intel Core i5-1240P', 8, 512], ['Dell', 'Latitude 3420', 'Intel Core i7-1165G7', 16, 512]],
  escritorio: [['Dell', 'OptiPlex 3090', 'Intel Core i5-10505', 8, 256], ['HP', 'ProDesk 400 G7', 'Intel Core i3-10100', 8, 1000], ['Lenovo', 'ThinkCentre M70s', 'Intel Core i5-10400', 16, 512]],
};
const equipos = [];
for (let i = 1; i <= 25; i++) {
  const tipo = i === 25 ? servidor! : i > 21 ? impresora! : i % 2 ? portatil! : escritorio!;
  const [marca, modelo, cpu, ramGb, discoGb] = tipo === servidor ? ['Dell', 'PowerEdge T150', 'Intel Xeon E-2314', 32, 4000] as const
    : tipo === impresora ? [uno(['Epson', 'HP']), uno(['EcoTank L3250', 'LaserJet M404']), null, null, null] as const : uno(tipo === portatil ? modelos.portatil : modelos.escritorio);
  const compra = sumarDias(hoy, -entero(200, 1400));
  const area = i <= 4 ? areas[0]! : tipo === servidor ? areas[2]! : uno(areas);
  equipos.push(await prisma.equipo.create({ data: {
    codigo: `EQ-${String(i).padStart(3, '0')}`, serial: `DEMO${String(100000 + i * 7919)}`, tipoId: tipo.id, marca, modelo, cpu, ramGb, discoGb,
    sistemaOperativo: tipo === servidor ? 'Ubuntu Server 24.04' : tipo === impresora ? null : uno(['Windows 11 Pro', 'Windows 10 Pro']),
    areaId: area.id, responsableId: i <= 2 ? usuaria!.id : null, fechaCompra: compra, garantiaHasta: siguienteFecha(compra, 3, 'ANIOS'), estado: i === 21 ? 'FUERA_DE_SERVICIO' : 'OPERATIVO',
  } }));
}

const repuestos = [];
for (const [codigo, nombre, inicial, stockMinimo, costoUnitario] of [
  ['SSD-480', 'Disco SSD 480 GB', 20, 3, 165000], ['RAM-8D4', 'Memoria RAM 8 GB DDR4', 22, 4, 98000], ['PASTA-T', 'Pasta térmica 4 g', 30, 5, 18000],
  ['FUENTE-5', 'Fuente de poder 500 W', 9, 3, 145000], ['TECL-USB', 'Teclado USB en español', 15, 5, 42000], ['TONER-58', 'Tóner compatible 58A', 5, 4, 120000],
] as const) {
  const r = await prisma.repuesto.create({ data: { codigo, nombre, stockMinimo, costoUnitario, existencias: inicial } });
  await prisma.movimientoRepuesto.create({ data: { repuestoId: r.id, tipo: 'ENTRADA', cantidad: inicial, saldo: inicial, costoUnitario, motivo: 'Inventario inicial', usuarioId: admin!.id, creadoEn: sumarDias(hoy, -220) } });
  repuestos.push({ ...r, saldo: inicial as number });
}

const fallas = [
  ['El equipo no enciende', 'Al presionar el botón de encendido no hay respuesta.', 'Fuente de poder averiada', 'Cambio de la fuente de poder', 3],
  ['Pantalla azul al iniciar', 'Aparece un error y el equipo se reinicia solo.', 'Sectores dañados en el disco', 'Cambio de disco e instalación del sistema', 0],
  ['Lentitud general', 'Los programas tardan mucho en abrir.', 'Memoria insuficiente para la carga de trabajo', 'Ampliación de la memoria RAM', 1],
  ['El teclado no responde', 'Varias teclas dejaron de funcionar.', 'Daño por derrame de líquido', 'Reemplazo del teclado', 4],
  ['Se calienta y se apaga', 'Se apaga después de una hora de uso.', 'Disipador con polvo y pasta térmica seca', 'Limpieza interna y cambio de pasta térmica', 2],
  ['Sin conexión a la red', 'No navega ni accede a las carpetas compartidas.', 'Controlador de red desactualizado', 'Actualización del controlador y prueba de conexión', null],
] as const;
const finales: EstadoOrden[] = ['PENDIENTE', 'PENDIENTE', 'ASIGNADA', 'ASIGNADA', 'ASIGNADA', 'EN_PROCESO', 'EN_PROCESO', 'EN_ESPERA_REPUESTO', 'FINALIZADA', 'FINALIZADA'];
const camino: Record<EstadoOrden, EstadoOrden[]> = {
  PENDIENTE: [], ASIGNADA: ['ASIGNADA'], EN_PROCESO: ['ASIGNADA', 'EN_PROCESO'], EN_ESPERA_REPUESTO: ['ASIGNADA', 'EN_PROCESO', 'EN_ESPERA_REPUESTO'],
  FINALIZADA: ['ASIGNADA', 'EN_PROCESO', 'FINALIZADA'], CERRADA: ['ASIGNADA', 'EN_PROCESO', 'FINALIZADA', 'CERRADA'], CANCELADA: ['CANCELADA'],
};
for (let i = 0; i < 40; i++) {
  const reciente = i >= 30;
  const estado: EstadoOrden = reciente ? finales[i - 30]! : i % 13 === 5 ? 'CANCELADA' : 'CERRADA';
  const preventiva = i % 5 < 2;
  const diasAtras = reciente ? 12 - (i - 30) : Math.round(205 - i * 6.3);
  const creadaEn = new Date(sumarDias(hoy, -diasAtras).getTime() + entero(13, 20) * HORA);
  // Los primeros equipos fallan más, para que la gráfica de fallas tenga sentido
  const computadores = equipos.slice(0, 20);
  const equipo = preventiva ? equipos[(i * 3) % 20]! : azar() < 0.45 ? computadores[entero(0, 3)]! : uno(computadores);
  const [titulo, descripcion, diagnostico, actividad, indiceRepuesto] = preventiva
    ? ['Mantenimiento preventivo semestral', 'Limpieza, revisión y actualización general del equipo.', 'Equipo en buen estado general', 'Limpieza, revisión y actualización', null] as const : uno(fallas);
  const terminada = estado === 'CERRADA' || estado === 'FINALIZADA';
  const inicio = new Date(creadaEn.getTime() + entero(2, 40) * HORA);
  const fin = new Date(inicio.getTime() + entero(1, preventiva ? 4 : 30) * HORA);
  const plantilla = preventiva ? plantillas.get(equipo.tipoId)! : null;
  const conTecnico = !['PENDIENTE', 'CANCELADA'].includes(estado);
  const trabajada = terminada || ['EN_PROCESO', 'EN_ESPERA_REPUESTO'].includes(estado);
  const o = await prisma.orden.create({ data: {
    tipo: preventiva ? 'PREVENTIVO' : 'CORRECTIVO', prioridad: (preventiva ? 'MEDIA' : uno(['MEDIA', 'ALTA', 'CRITICA'])) as Prioridad, estado, titulo, descripcion, equipoId: equipo.id,
    tecnicoId: conTecnico ? tecnico!.id : null, creadaPorId: supervisora!.id, plantillaId: plantilla?.id, creadaEn,
    fechaLimite: sumarDias(hoy, -diasAtras + (reciente ? uno([4, 9, 15, 20]) : uno([1, 3, 5]))),
    iniciadaEn: trabajada ? inicio : null, finalizadaEn: terminada ? fin : null, cerradaEn: estado === 'CERRADA' ? new Date(fin.getTime() + 5 * HORA) : null,
    diagnostico: trabajada ? diagnostico : null, costoManoObra: terminada ? entero(4, 14) * 10_000 : 0, recibidoPor: estado === 'CERRADA' ? usuaria!.nombre : null,
    ...(terminada && { actividades: { create: { descripcion: actividad, minutos: entero(3, 16) * 10, usuarioId: tecnico!.id, creadoEn: fin } } }),
    ...(terminada && plantilla && { respuestas: { create: plantilla.items.map((x) => ({ itemId: x.id, cumple: azar() > 0.08 })) } }),
  } });
  const momentos: Partial<Record<EstadoOrden, Date>> = { ASIGNADA: new Date(creadaEn.getTime() + HORA), EN_PROCESO: inicio, EN_ESPERA_REPUESTO: new Date(inicio.getTime() + HORA), FINALIZADA: fin, CERRADA: new Date(fin.getTime() + 5 * HORA), CANCELADA: new Date(creadaEn.getTime() + 3 * HORA) };
  let desde: EstadoOrden = 'PENDIENTE';
  await prisma.historialOrden.create({ data: { ordenId: o.id, hacia: 'PENDIENTE', usuarioId: supervisora!.id, creadoEn: creadaEn } });
  for (const hacia of camino[estado]) {
    const delTecnico = ['EN_PROCESO', 'EN_ESPERA_REPUESTO', 'FINALIZADA'].includes(hacia);
    await prisma.historialOrden.create({ data: { ordenId: o.id, desde, hacia, usuarioId: delTecnico ? tecnico!.id : supervisora!.id, creadoEn: momentos[hacia], comentario: hacia === 'CANCELADA' ? 'Reporte repetido' : hacia === 'EN_ESPERA_REPUESTO' ? 'Se espera la llegada del repuesto' : null } });
    desde = hacia;
  }
  if (terminada && indiceRepuesto !== null) {
    const r = repuestos[indiceRepuesto]!;
    if (r.saldo > 0) {
      r.saldo--;
      await prisma.movimientoRepuesto.create({ data: { repuestoId: r.id, tipo: 'SALIDA', cantidad: -1, saldo: r.saldo, costoUnitario: r.costoUnitario, motivo: `Usado en OT-${String(o.id).padStart(5, '0')}`, ordenId: o.id, usuarioId: tecnico!.id, creadoEn: fin } });
    }
  }
  if (['EN_PROCESO', 'EN_ESPERA_REPUESTO'].includes(estado)) await prisma.equipo.update({ where: { id: equipo.id }, data: { estado: 'EN_MANTENIMIENTO' } });
}
// El tóner queda por debajo del mínimo para mostrar la alerta
const toner = repuestos[5]!;
await prisma.movimientoRepuesto.create({ data: { repuestoId: toner.id, tipo: 'SALIDA', cantidad: -3, saldo: toner.saldo - 3, costoUnitario: toner.costoUnitario, motivo: 'Entrega a las impresoras de Ventas', usuarioId: admin!.id } });
toner.saldo -= 3;
for (const r of repuestos) await prisma.repuesto.update({ where: { id: r.id }, data: { existencias: r.saldo } });

for (const [i, e] of equipos.slice(4, 16).entries()) {
  const proximaFecha = sumarDias(hoy, 12 + i * 6);
  await prisma.programacion.create({ data: {
    nombre: 'Mantenimiento preventivo semestral', descripcion: 'Limpieza, revisión y actualización general del equipo.', equipoId: e.id, tecnicoId: tecnico!.id, plantillaId: plantillas.get(e.tipoId)!.id,
    frecuenciaValor: 6, frecuenciaUnidad: 'MESES', diaAncla: proximaFecha.getUTCDate(), proximaFecha,
  } });
}
await prisma.solicitud.create({ data: { equipoId: equipos[0]!.id, reportadaPorId: usuaria!.id, titulo: 'La pantalla parpadea', descripcion: 'Desde ayer la pantalla parpadea cada pocos minutos.' } });
await prisma.solicitud.create({ data: { equipoId: equipos[1]!.id, reportadaPorId: usuaria!.id, titulo: 'Cambio de fondo de pantalla', descripcion: 'Quisiera otro fondo de pantalla en el equipo.', estado: 'RECHAZADA', motivoRechazo: 'No corresponde a una falla del equipo' } });

const destino = new URL(process.env.DEMO_CREDENCIALES ?? 'credenciales-demo.txt', `file:///${process.cwd().replaceAll('\\', '/')}/`);
writeFileSync(destino, `Cuentas de demostración (contraseñas al azar, no subir a Git)\n\n${lineas.join('\n')}\n`, { mode: 0o600 });
console.info('Datos de demostración creados. Las contraseñas están en credenciales-demo.txt');
await prisma.$disconnect();
