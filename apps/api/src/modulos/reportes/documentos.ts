import ExcelJS from 'exceljs';
import PDFDocument from 'pdfkit';

/** Generadores de PDF y Excel. Reciben datos ya preparados: no consultan la base. */
export interface Tabla { titulo: string; subtitulo: string; columnas: { titulo: string; ancho: number; formato?: 'dinero' }[]; filas: (string | number | null)[][] }

const AZUL = '#1f4e79', GRIS = '#5b6673', BORDE = '#d5dbe1';
export const dinero = (n: number) => `$ ${Math.round(n).toLocaleString('es-CO')}`;
export const fechaHora = (f?: Date | null) => (f ? f.toLocaleString('es-CO', { timeZone: 'America/Bogota', dateStyle: 'medium', timeStyle: 'short' }) : '—');

function aBuffer(doc: PDFKit.PDFDocument): Promise<Buffer> {
  return new Promise((ok, error) => {
    const partes: Buffer[] = [];
    doc.on('data', (p: Buffer) => partes.push(p)).on('end', () => ok(Buffer.concat(partes))).on('error', error);
    doc.end();
  });
}
/** Se escribe al final porque el total de páginas solo se conoce entonces. */
function numerarPaginas(doc: PDFKit.PDFDocument) {
  const { start, count } = doc.bufferedPageRange();
  for (let i = start; i < start + count; i++) {
    doc.switchToPage(i);
    const margen = doc.page.margins.bottom;
    doc.page.margins.bottom = 0;
    doc.font('Helvetica').fontSize(8).fillColor(GRIS).text(`Generado ${fechaHora(new Date())}  ·  Página ${i + 1} de ${count}`, doc.page.margins.left, doc.page.height - 28, { align: 'center', width: doc.page.width - doc.page.margins.left * 2, lineBreak: false });
    doc.page.margins.bottom = margen;
  }
}

export function tablaPdf(t: Tabla) {
  const doc = new PDFDocument({ size: 'A4', layout: 'landscape', margin: 36, bufferPages: true, info: { Title: t.titulo } });
  const util = doc.page.width - 72;
  const suma = t.columnas.reduce((s, c) => s + c.ancho, 0);
  const anchos = t.columnas.map((c) => (c.ancho / suma) * util);
  doc.font('Helvetica-Bold').fontSize(16).fillColor(AZUL).text(t.titulo);
  doc.font('Helvetica').fontSize(9).fillColor(GRIS).text(t.subtitulo).moveDown(0.8);
  let y = doc.y;
  const fila = (celdas: string[], encabezado = false) => {
    doc.font(encabezado ? 'Helvetica-Bold' : 'Helvetica').fontSize(8);
    const alto = Math.max(...celdas.map((c, i) => doc.heightOfString(c, { width: anchos[i]! - 8 }))) + 8;
    if (y + alto > doc.page.height - 40) {
      doc.addPage();
      y = 36;
      if (!encabezado) fila(t.columnas.map((c) => c.titulo), true);
      doc.font('Helvetica').fontSize(8);
    }
    if (encabezado) doc.rect(36, y, util, alto).fill(AZUL);
    let x = 36;
    celdas.forEach((c, i) => {
      doc.fillColor(encabezado ? '#ffffff' : '#1b232b').text(c, x + 4, y + 4, { width: anchos[i]! - 8, align: t.columnas[i]!.formato ? 'right' : 'left' });
      x += anchos[i]!;
    });
    y += alto;
    if (!encabezado) doc.moveTo(36, y).lineTo(36 + util, y).lineWidth(0.5).stroke(BORDE);
  };
  fila(t.columnas.map((c) => c.titulo), true);
  for (const f of t.filas) fila(f.map((v, i) => (v === null ? '—' : t.columnas[i]!.formato ? dinero(Number(v)) : String(v))));
  if (!t.filas.length) doc.fillColor(GRIS).text('No hay registros con estos filtros.', 40, y + 8);
  numerarPaginas(doc);
  return aBuffer(doc);
}

export async function tablaExcel(t: Tabla) {
  const libro = new ExcelJS.Workbook();
  const hoja = libro.addWorksheet(t.titulo.slice(0, 31), { views: [{ state: 'frozen', ySplit: 3 }] });
  hoja.addRow([t.titulo]).font = { bold: true, size: 14, color: { argb: 'FF1F4E79' } };
  hoja.addRow([t.subtitulo]);
  const encabezado = hoja.addRow(t.columnas.map((c) => c.titulo));
  encabezado.eachCell((c) => { c.font = { bold: true, color: { argb: 'FFFFFFFF' } }; c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1F4E79' } }; });
  t.columnas.forEach((c, i) => { hoja.getColumn(i + 1).width = c.ancho; if (c.formato) hoja.getColumn(i + 1).numFmt = '"$" #,##0'; });
  t.filas.forEach((f) => hoja.addRow(f));
  hoja.autoFilter = { from: { row: 3, column: 1 }, to: { row: 3, column: t.columnas.length } };
  return Buffer.from(await libro.xlsx.writeBuffer());
}

export interface Informe {
  numero: string; titulo: string; estado: string; datos: [string, string][]; secciones: { titulo: string; lineas: string[] }[];
  totales: [string, string][]; imagenes: Buffer[]; firma: Buffer | null; recibidoPor: string | null;
}
export function informeOrdenPdf(d: Informe) {
  const doc = new PDFDocument({ size: 'A4', margin: 48, bufferPages: true, info: { Title: `Informe ${d.numero}` } });
  const util = doc.page.width - 96;
  const espacio = (alto: number) => { if (doc.y + alto > doc.page.height - 56) doc.addPage(); };
  const titulo = (t: string) => { espacio(50); doc.moveDown(0.8).font('Helvetica-Bold').fontSize(11).fillColor(AZUL).text(t, 48).moveDown(0.3); };
  doc.font('Helvetica').fontSize(9).fillColor(GRIS).text('INFORME DE MANTENIMIENTO');
  doc.font('Helvetica-Bold').fontSize(18).fillColor(AZUL).text(`${d.numero}  ·  ${d.estado}`);
  doc.fontSize(12).fillColor('#1b232b').text(d.titulo).moveDown(0.6);
  for (const [k, v] of d.datos) {
    espacio(16);
    doc.font('Helvetica-Bold').fontSize(9).fillColor(GRIS).text(`${k}: `, 48, doc.y, { continued: true }).font('Helvetica').fillColor('#1b232b').text(v);
  }
  for (const s of d.secciones) {
    titulo(s.titulo);
    for (const l of s.lineas.length ? s.lineas : ['Sin registros']) { espacio(14); doc.font('Helvetica').fontSize(9.5).fillColor('#1b232b').text(l, 48, doc.y, { width: util }).moveDown(0.15); }
  }
  titulo('Costos');
  for (const [k, v] of d.totales) doc.font('Helvetica').fontSize(9.5).fillColor('#1b232b').text(`${k}: ${v}`, 48);
  const imagen = (b: Buffer, x: number, y: number, fit: [number, number]) => {
    try { doc.image(b, x, y, { fit }); } catch { doc.fontSize(8).fillColor(GRIS).text('Imagen en formato no compatible con PDF', x, y, { width: fit[0] }); }
  };
  if (d.imagenes.length) {
    titulo('Evidencias');
    let y = doc.y;
    d.imagenes.forEach((b, i) => {
      if (i % 2 === 0 && y + 170 > doc.page.height - 56) { doc.addPage(); y = 48; }
      imagen(b, 48 + (i % 2) * (util / 2), y, [util / 2 - 12, 160]);
      if (i % 2 === 1 || i === d.imagenes.length - 1) y += 170;
    });
    doc.x = 48; doc.y = y;
  }
  espacio(120);
  titulo('Recibido a satisfacción');
  const y = doc.y;
  if (d.firma) imagen(d.firma, 48, y, [200, 60]);
  doc.moveTo(48, y + 66).lineTo(260, y + 66).lineWidth(0.7).stroke(GRIS);
  doc.font('Helvetica').fontSize(9).fillColor('#1b232b').text(d.recibidoPor ?? 'Sin firma', 48, y + 70);
  numerarPaginas(doc);
  return aBuffer(doc);
}
