import { ErrorApi, type Equipo, type HojaDeVida } from '@mantenimiento/shared';
import { Stack, router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, ScrollView, Text, View } from 'react-native';
import { Aviso, Boton, Dato, Fila, Insignia, Tarjeta, e, fecha, fechaHora } from '../../componentes/ui';
import { api, useDatos } from '../../nucleo/datos';
import { c } from '../../tema';

export default function FichaEquipo() {
  const { token } = useLocalSearchParams<{ token: string }>();
  const { ordenes } = useDatos();
  const mias = ordenes.filter((o) => o.equipo.qrToken === token);
  const [equipo, setEquipo] = useState<Equipo | null>(mias[0]?.equipo ?? null); // disponible sin conexión si hay una orden suya
  const [hoja, setHoja] = useState<HojaDeVida | null>(null);
  const [error, setError] = useState('');
  useEffect(() => {
    let vivo = true;
    void (async () => {
      try {
        const eq = await api.obtener<Equipo>(`/api/equipos/qr/${token}`);
        if (vivo) setEquipo(eq);
        const h = await api.obtener<HojaDeVida>(`/api/equipos/${eq.id}/hoja-de-vida`);
        if (vivo) setHoja(h);
      } catch (x) { if (vivo) setError(x instanceof ErrorApi && x.sinConexion ? 'Sin conexión: la hoja de vida se verá cuando vuelva la señal.' : (x as Error).message); }
    })();
    return () => { vivo = false; };
  }, [token]);
  return <ScrollView contentContainerStyle={e.pantalla}><Stack.Screen options={{ title: equipo?.codigo ?? 'Equipo' }} />
    {!equipo && !error && <ActivityIndicator color={c.marca} />}{!!error && <Aviso tipo="aviso">{error}</Aviso>}
    {equipo && <Tarjeta><Fila><Text style={e.titulo}>{equipo.codigo}</Text><Insignia valor={equipo.estado} /></Fila><Dato rotulo="Equipo" valor={`${equipo.marca} ${equipo.modelo}`} /><Dato rotulo="Serial" valor={equipo.serial} /><Dato rotulo="Ubicación" valor={`${equipo.area.sede.nombre} / ${equipo.area.nombre}`} /><Dato rotulo="Procesador" valor={equipo.cpu} /><Dato rotulo="Memoria y disco" valor={[equipo.ramGb && `${equipo.ramGb} GB de RAM`, equipo.discoGb && `${equipo.discoGb} GB de disco`].filter(Boolean).join(', ')} /><Dato rotulo="Sistema" valor={equipo.sistemaOperativo} /><Dato rotulo="Garantía hasta" valor={equipo.garantiaHasta && fecha(equipo.garantiaHasta)} /></Tarjeta>}
    {mias.length > 0 && <Tarjeta titulo="Sus órdenes en este equipo">{mias.map((o) => <Boton key={o.id} variante="secundario" icono="clipboard-outline" texto={`${o.numero}: ${o.titulo}`} onPress={() => router.push(`/orden/${o.id}`)} />)}</Tarjeta>}
    {hoja && <Tarjeta titulo="Hoja de vida">{hoja.ordenes.length ? hoja.ordenes.map((o) => <View key={o.id} style={{ borderTopWidth: 1, borderTopColor: c.gris, paddingTop: 8, gap: 3 }}><Fila><Text style={{ fontWeight: '600', color: c.tinta }}>{o.numero}</Text><Insignia valor={o.estado} /></Fila><Text style={e.texto}>{o.titulo}</Text><Text style={e.nota}>{fechaHora(o.creadaEn)}{o.diagnostico ? ` · ${o.diagnostico}` : ''}</Text></View>) : <Text style={e.nota}>El equipo no tiene intervenciones.</Text>}</Tarjeta>}
  </ScrollView>;
}
