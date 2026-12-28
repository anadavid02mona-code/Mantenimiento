import { router } from 'expo-router';
import { Pressable, Text, View } from 'react-native';
import { useDatos } from '../nucleo/datos';
import { c } from '../tema';
import { Aviso, fechaHora } from './ui';

export function EstadoConexion() {
  const { enLinea, sincronizando, cola, ultima, aviso, sincronizar } = useDatos();
  const errores = cola.filter((o) => o.error).length;
  const texto = sincronizando ? 'Sincronizando…' : !enLinea ? 'Sin conexión: puede seguir trabajando' : `Actualizado ${ultima ? fechaHora(ultima) : 'hace un momento'}`;
  return (
    <View style={{ gap: 8 }}>
      <Pressable accessibilityRole="button" accessibilityLabel={`${texto}. Toque para sincronizar`} onPress={() => void sincronizar()} style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', borderRadius: 8, padding: 10, backgroundColor: enLinea ? c.marcaSuave : c.ambarSuave }}>
        <Text style={{ color: enLinea ? c.marca : c.ambar, flex: 1 }}>{texto}</Text>{!sincronizando && <Text style={{ color: c.marca, fontWeight: '600' }}>Sincronizar</Text>}
      </Pressable>
      {cola.length > 0 && <Pressable accessibilityRole="button" onPress={() => router.push('/pendientes')}><Aviso tipo={errores ? 'error' : 'aviso'}>{errores ? `${errores === 1 ? 'Un cambio fue rechazado' : `${errores} cambios fueron rechazados`}. Toque para revisar.` : `${cola.length === 1 ? 'Un cambio' : `${cola.length} cambios`} sin enviar. Toque para ver.`}</Aviso></Pressable>}
      {!!aviso && <Aviso tipo="aviso">{aviso}</Aviso>}
    </View>
  );
}
