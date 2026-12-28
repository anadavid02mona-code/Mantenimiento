import { useRef, useState, type PointerEvent } from 'react';
import { Boton } from './ui';

/** Recuadro para firmar con el dedo, lápiz o ratón. Entrega un PNG. */
export function Firma({ alCambiar }: { alCambiar(png: string | null): void }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const trazando = useRef(false);
  const [hay, setHay] = useState(false);
  const punto = (e: PointerEvent) => { const c = ref.current!, r = c.getBoundingClientRect(); return [((e.clientX - r.left) * c.width) / r.width, ((e.clientY - r.top) * c.height) / r.height] as const; };
  const iniciar = (e: PointerEvent) => {
    const c = ref.current!.getContext('2d')!;
    ref.current!.setPointerCapture(e.pointerId);
    trazando.current = true;
    c.lineWidth = 3; c.lineCap = c.lineJoin = 'round'; c.strokeStyle = '#12304b';
    c.beginPath(); c.moveTo(...punto(e));
  };
  const mover = (e: PointerEvent) => { if (!trazando.current) return; const c = ref.current!.getContext('2d')!; c.lineTo(...punto(e)); c.stroke(); if (!hay) setHay(true); };
  const soltar = () => { if (!trazando.current) return; trazando.current = false; if (hay) alCambiar(ref.current!.toDataURL('image/png')); };
  const limpiar = () => { ref.current!.getContext('2d')!.clearRect(0, 0, 600, 200); setHay(false); alCambiar(null); };
  return (
    <div>
      <div className="mb-1 flex items-center justify-between"><span className="font-medium">Firma *</span><Boton variante="texto" onClick={limpiar} disabled={!hay}>Limpiar</Boton></div>
      <canvas ref={ref} width={600} height={200} aria-label="Recuadro para firmar" onPointerDown={iniciar} onPointerMove={mover} onPointerUp={soltar} onPointerCancel={soltar} className="w-full touch-none rounded-md border border-borde bg-white" />
    </div>
  );
}
