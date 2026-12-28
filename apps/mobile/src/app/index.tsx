import { Stack, router } from 'expo-router';
import { useState } from 'react';
import { FlatList, Pressable, RefreshControl, Text, View } from 'react-native';
import { EstadoConexion } from '../componentes/EstadoConexion';
import { Boton, BotonIcono, Campo, Fila, Insignia, Vacio, e, fecha } from '../componentes/ui';
import { useDatos } from '../nucleo/datos';
import { c } from '../tema';

export default function MisOrdenes() {
  const { ordenes, sincronizando, sincronizar, ultima } = useDatos();
  const [buscar, setBuscar] = useState('');
  const t = buscar.trim().toLowerCase();
  const lista = ordenes.filter((o) => `${o.numero} ${o.titulo} ${o.equipo.codigo} ${o.equipo.serial}`.toLowerCase().includes(t));
  return (
    <>
      <Stack.Screen options={{ headerRight: () => <BotonIcono icono="person-circle-outline" titulo="Mi cuenta" color={c.blanco} onPress={() => router.push('/cuenta')} /> }} />
      <FlatList data={lista} keyExtractor={(o) => String(o.id)} contentContainerStyle={e.pantalla} keyboardShouldPersistTaps="handled" refreshControl={<RefreshControl refreshing={sincronizando} onRefresh={() => void sincronizar()} />}
        ListHeaderComponent={<View style={{ gap: 12 }}><EstadoConexion /><Boton icono="qr-code-outline" texto="Escanear equipo" onPress={() => router.push('/escanear')} />{ordenes.length > 3 && <Campo rotulo="Buscar" value={buscar} onChangeText={setBuscar} placeholder="Número, título o equipo" />}</View>}
        ListEmptyComponent={<Vacio icono="checkmark-done-outline" texto={!ultima && sincronizando ? 'Descargando sus órdenes…' : t ? 'Ninguna orden coincide con la búsqueda.' : 'No tiene órdenes por atender.'} />}
        renderItem={({ item: o }) => (
          <Pressable accessibilityRole="button" onPress={() => router.push(`/orden/${o.id}`)} style={({ pressed }) => [e.tarjeta, pressed && { borderColor: c.marca }]}>
            <Fila><Text style={{ color: c.marca, fontWeight: '700' }}>{o.numero}</Text><Insignia valor={o.estado} />{o.vencida && <Insignia valor="VENCIDA" texto="Vencida" />}{['ALTA', 'CRITICA'].includes(o.prioridad) && <Insignia valor={o.prioridad} />}</Fila>
            <Text style={e.titulo}>{o.titulo}</Text><Text style={e.nota}>{o.equipo.codigo} · {o.equipo.marca} {o.equipo.modelo}{'\n'}{o.equipo.area.sede.nombre} / {o.equipo.area.nombre} · Límite: {fecha(o.fechaLimite)}</Text>
            {o.pendientes > 0 && <Text style={{ color: o.conError ? c.rojo : c.ambar, fontSize: 13 }}>{o.conError ? 'Tiene un cambio rechazado' : `Sin enviar: ${o.pendientes}`}</Text>}
          </Pressable>)} />
    </>
  );
}
