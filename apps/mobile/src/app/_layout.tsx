import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { ActivityIndicator, View } from 'react-native';
import { ProveedorDatos, useDatos } from '../nucleo/datos';
import { c } from '../tema';

export default function Raiz() { return <ProveedorDatos><StatusBar style="light" /><Rutas /></ProveedorDatos>; }

function Rutas() {
  const { cargando, usuario } = useDatos();
  if (cargando) return <View style={{ flex: 1, justifyContent: 'center', backgroundColor: c.fondo }}><ActivityIndicator size="large" color={c.marca} accessibilityLabel="Cargando" /></View>;
  return (
    <Stack screenOptions={{ headerStyle: { backgroundColor: c.marcaOscura }, headerTintColor: c.blanco, contentStyle: { backgroundColor: c.fondo } }}>
      <Stack.Protected guard={!!usuario}>
        <Stack.Screen name="index" options={{ title: 'Mis órdenes' }} /><Stack.Screen name="orden/[id]" options={{ title: 'Orden' }} /><Stack.Screen name="escanear" options={{ title: 'Escanear equipo' }} />
        <Stack.Screen name="equipo/[token]" options={{ title: 'Equipo' }} /><Stack.Screen name="pendientes" options={{ title: 'Cambios sin enviar' }} /><Stack.Screen name="cuenta" options={{ title: 'Mi cuenta' }} />
      </Stack.Protected>
      <Stack.Protected guard={!usuario}><Stack.Screen name="entrar" options={{ headerShown: false }} /></Stack.Protected>
    </Stack>
  );
}
