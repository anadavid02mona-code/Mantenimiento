import { CameraView, useCameraPermissions } from 'expo-camera';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { Linking, StyleSheet, Text, View } from 'react-native';
import { Boton, Vacio } from '../componentes/ui';
import { c } from '../tema';

export default function Escanear() {
  const [permiso, pedir] = useCameraPermissions();
  const [activa, setActiva] = useState(true);
  const [mensaje, setMensaje] = useState('Apunte al código QR del equipo');
  const leido = useRef(false);
  useFocusEffect(useCallback(() => { leido.current = false; setActiva(true); return () => setActiva(false); }, []));
  if (!permiso) return null;
  if (!permiso.granted) return <Vacio icono="camera-outline" texto="Para leer el código QR la aplicación necesita usar la cámara."><Boton texto={permiso.canAskAgain ? 'Permitir cámara' : 'Abrir ajustes'} onPress={() => void (permiso.canAskAgain ? pedir() : Linking.openSettings())} /></Vacio>;
  const alLeer = ({ data }: { data: string }) => {
    if (leido.current) return;
    const token = /^mantenimiento:([0-9a-f-]{36})$/i.exec(data)?.[1];
    if (!token) return setMensaje('Ese código no es de un equipo registrado');
    leido.current = true;
    router.replace(`/equipo/${token}`);
  };
  return <View style={{ flex: 1, backgroundColor: '#000' }}>{activa && <CameraView style={StyleSheet.absoluteFill} barcodeScannerSettings={{ barcodeTypes: ['qr'] }} onBarcodeScanned={alLeer} />}
    <View pointerEvents="none" style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 20 }}><View style={{ width: 240, height: 240, borderWidth: 3, borderColor: c.blanco, borderRadius: 16 }} /><Text style={{ color: c.blanco, backgroundColor: 'rgba(0,0,0,0.65)', padding: 10, borderRadius: 8, fontSize: 16 }}>{mensaje}</Text></View></View>;
}
