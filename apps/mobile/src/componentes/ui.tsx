import { etiqueta } from '@mantenimiento/shared';
import Ionicons from '@expo/vector-icons/Ionicons';
import type { ComponentProps, ReactNode } from 'react';
import { ActivityIndicator, Alert, Platform, Pressable, StyleSheet, Text, TextInput, View, type TextInputProps } from 'react-native';
import { c, tono } from '../tema';

export type Icono = ComponentProps<typeof Ionicons>['name'];
export function Boton({ texto, icono, variante = 'principal', cargando, disabled, onPress, ancho }: { texto: string; icono?: Icono; variante?: 'principal' | 'secundario' | 'texto'; cargando?: boolean; disabled?: boolean; onPress(): void; ancho?: boolean }) {
  const color = variante === 'principal' ? c.blanco : c.marca;
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ disabled: disabled || cargando, busy: cargando }} disabled={disabled || cargando} onPress={onPress}
      style={({ pressed }) => [e.boton, variante === 'principal' && { backgroundColor: c.marca }, variante === 'secundario' && { borderWidth: 1, borderColor: c.borde, backgroundColor: c.blanco }, ancho && { flex: 1 }, (pressed || disabled || cargando) && { opacity: 0.6 }]}>
      {cargando ? <ActivityIndicator color={color} /> : icono && <Ionicons name={icono} size={19} color={color} />}<Text style={{ color, fontWeight: '600', fontSize: 15 }}>{texto}</Text>
    </Pressable>
  );
}
export function BotonIcono({ icono, titulo, onPress, color = c.suave }: { icono: Icono; titulo: string; onPress(): void; color?: string }) {
  return <Pressable accessibilityRole="button" accessibilityLabel={titulo} hitSlop={6} onPress={onPress} style={({ pressed }) => [e.icono, pressed && { opacity: 0.5 }]}><Ionicons name={icono} size={22} color={color} /></Pressable>;
}
export function Campo({ rotulo, error, style, ...p }: TextInputProps & { rotulo: string; error?: string }) {
  return <View style={{ gap: 4 }}><Text style={e.rotulo}>{rotulo}</Text><TextInput accessibilityLabel={rotulo} placeholderTextColor={c.suave} {...p} style={[e.control, p.multiline && { minHeight: 84, textAlignVertical: 'top' }, !!error && { borderColor: c.rojo }, style]} />{!!error && <Text style={{ color: c.rojo, fontSize: 13 }}>{error}</Text>}</View>;
}
export function Insignia({ valor, texto }: { valor: string; texto?: string }) {
  const [fondo, color] = tono(valor);
  return <View style={[e.insignia, { backgroundColor: fondo }]}><Text style={{ color, fontSize: 12, fontWeight: '600' }}>{texto ?? etiqueta(valor)}</Text></View>;
}
export const Tarjeta = ({ titulo, children }: { titulo?: string; children: ReactNode }) => <View style={e.tarjeta}>{titulo && <Text accessibilityRole="header" style={e.titulo}>{titulo}</Text>}{children}</View>;
export const Dato = ({ rotulo, valor }: { rotulo: string; valor?: string | number | null }) => <View><Text style={e.nota}>{rotulo}</Text><Text style={e.texto}>{valor || '—'}</Text></View>;
export function Aviso({ tipo = 'error', children }: { tipo?: 'error' | 'aviso'; children: string }) {
  const [fondo, color] = tipo === 'error' ? [c.rojoSuave, c.rojo] : [c.ambarSuave, c.ambar];
  return <View accessibilityRole="alert" style={{ backgroundColor: fondo, borderRadius: 8, padding: 10, flexDirection: 'row', gap: 8 }}><Ionicons name="alert-circle-outline" size={19} color={color} /><Text style={{ color, flex: 1 }}>{children}</Text></View>;
}
export const Vacio = ({ icono, texto, children }: { icono: Icono; texto: string; children?: ReactNode }) => <View style={{ alignItems: 'center', gap: 12, padding: 32 }}><Ionicons name={icono} size={34} color={c.suave} /><Text style={[e.texto, { color: c.suave, textAlign: 'center' }]}>{texto}</Text>{children}</View>;
export const Fila = ({ children }: { children: ReactNode }) => <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}>{children}</View>;

export function confirmar(titulo: string, texto: string, boton: string, accion: () => void) {
  if (Platform.OS === 'web') { if (window.confirm(`${titulo}\n${texto}`)) accion(); return; }
  Alert.alert(titulo, texto, [{ text: 'Volver', style: 'cancel' }, { text: boton, style: 'destructive', onPress: accion }]);
}
const INTL = { timeZone: 'America/Bogota' };
export const fechaHora = (s?: string | null) => (s ? new Date(s).toLocaleString('es-CO', { ...INTL, dateStyle: 'medium', timeStyle: 'short' }) : '—');
export const fecha = (s?: string | null) => (s ? new Date(s).toLocaleDateString('es-CO', { timeZone: 'UTC', day: 'numeric', month: 'short', year: 'numeric' }) : 'Sin fecha');

export const e = StyleSheet.create({
  boton: { minHeight: 46, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, borderRadius: 8, paddingHorizontal: 14 },
  icono: { minWidth: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  rotulo: { fontWeight: '600', color: c.tinta }, control: { borderWidth: 1, borderColor: c.borde, borderRadius: 8, backgroundColor: c.blanco, paddingHorizontal: 12, paddingVertical: 10, fontSize: 16, color: c.tinta },
  insignia: { borderRadius: 99, paddingHorizontal: 9, paddingVertical: 3 }, tarjeta: { backgroundColor: c.blanco, borderWidth: 1, borderColor: c.borde, borderRadius: 10, padding: 14, gap: 10 },
  titulo: { fontSize: 16, fontWeight: '700', color: c.tinta }, texto: { fontSize: 15, color: c.tinta }, nota: { fontSize: 13, color: c.suave },
  pantalla: { padding: 14, gap: 14, paddingBottom: 48 }, linea: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, borderTopWidth: 1, borderTopColor: c.gris, paddingTop: 8 },
});
