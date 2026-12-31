import { erroresPorCampo, loginEsquema } from '@mantenimiento/shared';
import { useState } from 'react';
import { Image, ScrollView, Text, View } from 'react-native';
import { Aviso, Boton, Campo, e } from '../componentes/ui';
import { useDatos } from '../nucleo/datos';
import { c } from '../tema';

export default function Entrar() {
  const { entrar } = useDatos();
  const [correo, setCorreo] = useState('');
  const [clave, setClave] = useState('');
  const [errores, setErrores] = useState<Record<string, string>>({});
  const [enviando, setEnviando] = useState(false);
  const enviar = async () => {
    const r = loginEsquema.safeParse({ correo, clave });
    if (!r.success) return setErrores(erroresPorCampo(r.error));
    setErrores({});
    setEnviando(true);
    try { await entrar(r.data.correo, r.data.clave); } catch (x) { setErrores({ general: (x as Error).message }); setEnviando(false); }
  };
  return (
    <ScrollView contentContainerStyle={{ flexGrow: 1, justifyContent: 'center', padding: 24 }} keyboardShouldPersistTaps="handled">
      <View style={{ gap: 16, maxWidth: 420, width: '100%', alignSelf: 'center' }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}><Image source={require('../../assets/icono.png')} style={{ width: 52, height: 52, borderRadius: 12 }} accessibilityIgnoresInvertColors /><View><Text style={{ fontSize: 21, fontWeight: '700', color: c.marca }}>SIGTEC</Text><Text style={e.nota}>Mantenimiento · Aplicación para técnicos</Text></View></View>
        <Campo rotulo="Correo" value={correo} onChangeText={setCorreo} error={errores.correo} autoCapitalize="none" autoComplete="email" keyboardType="email-address" returnKeyType="next" />
        <Campo rotulo="Contraseña" value={clave} onChangeText={setClave} error={errores.clave} secureTextEntry autoComplete="current-password" onSubmitEditing={() => void enviar()} />
        {errores.general && <Aviso>{errores.general}</Aviso>}<Boton texto="Entrar" cargando={enviando} onPress={() => void enviar()} />
      </View>
    </ScrollView>
  );
}
