import { useMemo, useRef, useState } from 'react';
import { PanResponder, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { c } from '../tema';
import { Boton } from './ui';

/** Recuadro para firmar con el dedo. Entrega un PNG como el de la web. */
export function Firma({ alGuardar, cargando }: { alGuardar(png: string): void; cargando?: boolean }) {
  const [trazos, setTrazos] = useState<string[]>([]);
  const svg = useRef<Svg>(null);
  const pan = useMemo(() => {
    const punto = (n: { locationX: number; locationY: number }) => `${n.locationX.toFixed(1)} ${n.locationY.toFixed(1)}`;
    return PanResponder.create({
      onStartShouldSetPanResponder: () => true, onMoveShouldSetPanResponder: () => true, onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: (x) => { const p = punto(x.nativeEvent); setTrazos((t) => [...t, `M${p}`]); },
      onPanResponderMove: (x) => { const p = punto(x.nativeEvent); setTrazos((t) => [...t.slice(0, -1), `${t.at(-1)} L${p}`]); },
    });
  }, []);
  const hay = trazos.some((t) => t.includes('L'));
  return (
    <View style={{ gap: 10 }}>
      <View accessibilityLabel="Recuadro para firmar" style={{ height: 200, borderWidth: 1, borderColor: c.borde, borderRadius: 8, backgroundColor: c.blanco, overflow: 'hidden' }} {...pan.panHandlers}>
        <Svg ref={svg} width="100%" height="100%" pointerEvents="none">{trazos.map((d, i) => <Path key={i} d={d} stroke={c.marcaOscura} strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" fill="none" />)}</Svg>
      </View>
      <View style={{ flexDirection: 'row', gap: 10 }}><Boton ancho variante="secundario" texto="Limpiar" disabled={!trazos.length} onPress={() => setTrazos([])} />
        <Boton ancho texto="Guardar firma" disabled={!hay} cargando={cargando} onPress={() => svg.current?.toDataURL((b64) => alGuardar(`data:image/png;base64,${b64.replace(/^data:.*?,/, '').replace(/\s/g, '')}`))} /></View>
    </View>
  );
}
