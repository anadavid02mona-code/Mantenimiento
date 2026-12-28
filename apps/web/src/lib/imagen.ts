/** Reduce la foto a 1600 px y la vuelve JPEG antes de subirla: ahorra datos y quita la ubicación GPS. */
export async function prepararImagen(archivo: File): Promise<FormData> {
  const img = await createImageBitmap(archivo).catch(() => { throw new Error('El archivo no es una imagen válida'); });
  const escala = Math.min(1, 1600 / Math.max(img.width, img.height));
  const c = Object.assign(document.createElement('canvas'), { width: Math.round(img.width * escala), height: Math.round(img.height * escala) });
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#fff'; // los PNG transparentes quedarían negros en JPEG
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.drawImage(img, 0, 0, c.width, c.height);
  img.close();
  const blob = await new Promise<Blob>((ok, error) => c.toBlob((b) => (b ? ok(b) : error(new Error('No se pudo procesar la imagen'))), 'image/jpeg', 0.85));
  const f = new FormData();
  f.append('archivo', blob, `${archivo.name.replace(/\.[^.]*$/, '') || 'foto'}.jpg`);
  return f;
}
