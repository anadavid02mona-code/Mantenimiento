import Constants from 'expo-constants';
import { ScrollView } from 'react-native';
import { EstadoConexion } from '../componentes/EstadoConexion';
import { Boton, Dato, Tarjeta, confirmar, e } from '../componentes/ui';
import { URL_API, useDatos } from '../nucleo/datos';

export default function Cuenta() {
  const { usuario, cola, salir } = useDatos();
  return <ScrollView contentContainerStyle={e.pantalla}><EstadoConexion /><Tarjeta><Dato rotulo="Nombre" valor={usuario?.nombre} /><Dato rotulo="Correo" valor={usuario?.correo} /><Dato rotulo="Servidor" valor={URL_API} /><Dato rotulo="Versión" valor={Constants.expoConfig?.version} /></Tarjeta>
    <Boton variante="secundario" icono="log-out-outline" texto="Cerrar sesión" onPress={() => confirmar('Cerrar sesión', cola.length ? `Tiene ${cola.length} cambio(s) sin enviar. Se conservarán en este teléfono y se enviarán cuando vuelva a entrar.` : 'Deberá escribir su contraseña para volver a entrar.', 'Cerrar sesión', () => void salir())} /></ScrollView>;
}
