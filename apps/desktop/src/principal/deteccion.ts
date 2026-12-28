import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

/** Lo que entrega Windows, sin interpretar. */
export interface Lectura {
  fabricante?: string; modelo?: string; serial?: string; serialPlaca?: string; uuid?: string; cpu?: string; memoria?: number; discos?: number[]; sistema?: string;
}
export interface Deteccion { serial: string; marca: string; modelo: string; cpu: string | null; ramGb: number | null; discoGb: number | null; sistemaOperativo: string | null }

// Texto fijo: ningún dato del usuario entra en la orden. Solo consulta, no modifica nada.
const CONSULTA = `
$ErrorActionPreference = 'SilentlyContinue'
[Console]::OutputEncoding = [Text.Encoding]::UTF8
$c = Get-CimInstance Win32_ComputerSystem
$p = Get-CimInstance Win32_ComputerSystemProduct
$modelo = $c.Model
if ($c.Manufacturer -match 'lenovo' -and $p.Version) { $modelo = $p.Version }
@{
  fabricante = $c.Manufacturer; modelo = $modelo; uuid = $p.UUID
  serial = (Get-CimInstance Win32_BIOS).SerialNumber
  serialPlaca = (Get-CimInstance Win32_BaseBoard).SerialNumber
  cpu = (Get-CimInstance Win32_Processor | Select-Object -First 1).Name
  memoria = [double](Get-CimInstance Win32_PhysicalMemory | Measure-Object Capacity -Sum).Sum
  discos = @(Get-CimInstance Win32_DiskDrive | Where-Object { $_.MediaType -like 'Fixed*' -and $_.InterfaceType -ne 'USB' } | ForEach-Object { [double]$_.Size })
  sistema = (Get-CimInstance Win32_OperatingSystem).Caption
} | ConvertTo-Json -Compress`;

const limpiar = (s?: string) => s?.replace(/\s+/g, ' ').trim() ?? '';
/** Muchos equipos armados traen textos de relleno en vez de un serial. */
const GENERICO = /^(|0+|1234567890?|none|n\/?a|default string|to be filled.*|system (serial number|manufacturer|product name)|not (specified|applicable|available)|invalid|unknown|o\.e\.m\.?)$/i;
const util = (s?: string) => { const t = limpiar(s); return GENERICO.test(t) ? '' : t; };

export function interpretar(l: Lectura): Deteccion {
  const uuid = util(l.uuid);
  const serial = util(l.serial) || util(l.serialPlaca) || (/^(0|f|-)+$/i.test(uuid) ? '' : uuid);
  if (!serial) throw new Error('Este computador no informa un número de serie. Regístrelo a mano en Equipos.');
  const disco = (l.discos ?? []).reduce((s, d) => s + d, 0);
  return {
    serial: serial.slice(0, 80), marca: (util(l.fabricante).replace(/,?\s+(inc|corporation|corp|ltd)\.?$/i, '') || 'Sin marca').slice(0, 60), modelo: (util(l.modelo) || 'Sin modelo').slice(0, 80),
    cpu: limpiar(l.cpu?.replace(/\((R|TM)\)/gi, '')).slice(0, 120) || null, ramGb: l.memoria ? Math.round(l.memoria / 2 ** 30) : null,
    discoGb: disco ? Math.round(disco / 1e9) : null, // los fabricantes cuentan los discos en GB decimales
    sistemaOperativo: limpiar(l.sistema?.replace(/^Microsoft /, '')).slice(0, 100) || null,
  };
}
export async function detectar(): Promise<Deteccion> {
  if (process.platform !== 'win32') throw new Error('La detección solo está disponible en Windows.');
  const { stdout } = await promisify(execFile)('powershell.exe', ['-NoProfile', '-NonInteractive', '-EncodedCommand', Buffer.from(CONSULTA, 'utf16le').toString('base64')], { timeout: 30_000, windowsHide: true })
    .catch(() => { throw new Error('Windows no permitió leer las características del equipo.'); });
  return interpretar(JSON.parse(stdout) as Lectura);
}
