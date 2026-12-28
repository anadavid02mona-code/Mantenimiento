import { actividadEsquema, erroresPorCampo, etiqueta, faltaParaFinalizar, firmaEsquema, trabajoOrdenEsquema, type EstadoOrden, type ItemRespondido } from '@mantenimiento/shared';
import Ionicons from '@expo/vector-icons/Ionicons';
import { randomUUID } from 'expo-crypto';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import { Stack, router, useLocalSearchParams } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { Image, KeyboardAvoidingView, Linking, Modal, Platform, Pressable, ScrollView, Text, View } from 'react-native';
import { Firma } from '../../componentes/Firma';
import { Aviso, Boton, BotonIcono, Campo, Dato, Fila, Insignia, Tarjeta, Vacio, confirmar, e, fecha, fechaHora } from '../../componentes/ui';
import { conservarFoto } from '../../nucleo/almacen';
import { operacionDeActividadLocal, type OrdenLocal } from '../../nucleo/cola';
import { useDatos } from '../../nucleo/datos';
import { c } from '../../tema';

export default function PantallaOrden() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const o = useDatos().ordenes.find((x) => x.id === Number(id));
  if (!o) return <Vacio icono="checkmark-circle-outline" texto="Esta orden ya no está entre sus pendientes."><Boton texto="Ver mis órdenes" onPress={() => router.dismissTo('/')} /></Vacio>;
  return <Detalle key={o.id} o={o} />;
}

function Detalle({ o }: { o: OrdenLocal }) {
  const { encolar } = useDatos();
  const [dialogo, setDialogo] = useState<EstadoOrden | 'firma' | null>(null);
  const editable = o.permisos.editarTrabajo;
  const falta = faltaParaFinalizar(o);
  const cambiar = (estado: EstadoOrden, comentario?: string) => { encolar({ ordenId: o.id, tipo: 'estado', datos: { estado, comentario } }); setDialogo(null); };
  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Stack.Screen options={{ title: o.numero }} />
      <ScrollView contentContainerStyle={e.pantalla} keyboardShouldPersistTaps="handled">
        {o.conError && <Pressable accessibilityRole="button" onPress={() => router.push('/pendientes')}><Aviso>El servidor rechazó un cambio de esta orden. Toque para revisarlo.</Aviso></Pressable>}
        {o.pendientes > 0 && !o.conError && <Aviso tipo="aviso">{`Cambios guardados en el teléfono, sin enviar: ${o.pendientes}`}</Aviso>}
        <Tarjeta><Fila><Insignia valor={o.estado} /><Insignia valor={o.tipo} /><Insignia valor={o.prioridad} texto={`Prioridad ${etiqueta(o.prioridad).toLowerCase()}`} />{o.vencida && <Insignia valor="VENCIDA" texto="Vencida" />}</Fila><Text style={e.titulo}>{o.titulo}</Text><Text style={e.texto}>{o.descripcion}</Text>
          <Dato rotulo="Equipo" valor={`${o.equipo.codigo} · ${o.equipo.marca} ${o.equipo.modelo}`} /><Dato rotulo="Ubicación" valor={`${o.equipo.area.sede.nombre} / ${o.equipo.area.nombre}`} /><Dato rotulo="Fecha límite" valor={fecha(o.fechaLimite)} />{o.solicitud && <Dato rotulo="Reportada por" valor={o.solicitud.reportadaPor.nombre} />}
          <Boton variante="texto" icono="information-circle-outline" texto="Ver equipo y hoja de vida" onPress={() => router.push(`/equipo/${o.equipo.qrToken}`)} /></Tarjeta>
        {o.estado === 'ASIGNADA' && <Boton icono="play-outline" texto="Iniciar trabajo" onPress={() => cambiar('EN_PROCESO')} />}
        {o.estado === 'EN_ESPERA_REPUESTO' && <Boton icono="play-outline" texto="Reanudar trabajo" onPress={() => cambiar('EN_PROCESO')} />}
        <Diagnostico o={o} editable={editable} /><Actividades o={o} editable={editable} />{o.checklist && <Checklist o={o} editable={editable} />}<Repuestos o={o} editable={editable} /><Evidencias o={o} editable={editable} />
        <Tarjeta titulo="Recibido a satisfacción">{o.recibidoPor ? <Text style={e.texto}>Firmó {o.recibidoPor}</Text> : <Text style={e.nota}>Todavía no hay firma.</Text>}{o.firmaLocal && <Image source={{ uri: o.firmaLocal }} style={{ height: 90 }} resizeMode="contain" accessibilityLabel={`Firma de ${o.recibidoPor}`} />}{o.permisos.firmar && <Boton variante="secundario" icono="create-outline" texto={o.recibidoPor ? 'Cambiar firma' : 'Pedir firma'} onPress={() => setDialogo('firma')} />}</Tarjeta>
        {o.estado === 'EN_PROCESO' && <View style={{ gap: 10 }}>{falta.length > 0 && <Text style={e.nota}>Para finalizar falta {falta.join(', ')}.</Text>}<Boton icono="checkmark-circle-outline" texto="Finalizar orden" disabled={falta.length > 0} onPress={() => setDialogo('FINALIZADA')} /><Boton variante="secundario" icono="pause-outline" texto="Esperar repuesto" onPress={() => setDialogo('EN_ESPERA_REPUESTO')} /></View>}
        <Tarjeta titulo="Historial">{o.historial.map((h) => <View key={h.id} style={{ gap: 3 }}><Fila><Insignia valor={h.hacia} /><Text style={e.nota}>{fechaHora(h.creadoEn)}</Text></Fila><Text style={e.nota}>{h.usuario?.nombre ?? 'Sistema'}{h.comentario ? `: ${h.comentario}` : ''}</Text></View>)}</Tarjeta>
      </ScrollView>
      {dialogo === 'firma' ? <PedirFirma o={o} alCerrar={() => setDialogo(null)} /> : dialogo && <Comentario hacia={dialogo} sinFirma={!o.recibidoPor} alCerrar={() => setDialogo(null)} alAceptar={(t) => cambiar(dialogo, t)} />}
    </KeyboardAvoidingView>
  );
}
interface Parte { o: OrdenLocal; editable: boolean }

function Hoja({ titulo, alCerrar, children }: { titulo: string; alCerrar(): void; children: ReactNode }) {
  return <Modal transparent animationType="slide" onRequestClose={alCerrar}><KeyboardAvoidingView behavior="padding" style={{ flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(18,48,75,0.5)' }}><View accessibilityViewIsModal style={{ backgroundColor: c.blanco, borderTopLeftRadius: 16, borderTopRightRadius: 16, padding: 18, paddingBottom: 34, gap: 14 }}>
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}><Text accessibilityRole="header" style={e.titulo}>{titulo}</Text><BotonIcono icono="close" titulo="Cerrar" onPress={alCerrar} /></View>{children}</View></KeyboardAvoidingView></Modal>;
}
function Comentario({ hacia, sinFirma, alCerrar, alAceptar }: { hacia: EstadoOrden; sinFirma: boolean; alCerrar(): void; alAceptar(t?: string): void }) {
  const [t, setT] = useState('');
  const obligatorio = hacia === 'EN_ESPERA_REPUESTO';
  return <Hoja titulo={obligatorio ? 'Esperar repuesto' : 'Finalizar orden'} alCerrar={alCerrar}>{!obligatorio && <Text style={e.texto}>{sinFirma ? 'La orden no tiene firma de recibido. Pídala antes de finalizar: sin ella no se podrá cerrar.' : 'La orden saldrá de su lista y el administrador podrá cerrarla.'}</Text>}<Campo rotulo={obligatorio ? 'Qué repuesto falta' : 'Comentario (opcional)'} value={t} onChangeText={setT} maxLength={500} multiline /><Boton texto="Confirmar" disabled={obligatorio && !t.trim()} onPress={() => alAceptar(t.trim() || undefined)} /></Hoja>;
}
function PedirFirma({ o, alCerrar }: { o: OrdenLocal; alCerrar(): void }) {
  const { encolar } = useDatos();
  const [nombre, setNombre] = useState(o.recibidoPor ?? o.solicitud?.reportadaPor.nombre ?? '');
  const [error, setError] = useState('');
  return <Hoja titulo="Firma de recibido" alCerrar={alCerrar}><Campo rotulo="Nombre de quien recibe" value={nombre} onChangeText={setNombre} maxLength={120} error={error} /><Firma alGuardar={(imagen) => { const r = firmaEsquema.safeParse({ recibidoPor: nombre, imagen }); if (!r.success) return setError(Object.values(erroresPorCampo(r.error))[0]!); encolar({ ordenId: o.id, tipo: 'firma', datos: r.data }); alCerrar(); }} /></Hoja>;
}
function Diagnostico({ o, editable }: Parte) {
  const { encolar } = useDatos();
  const [texto, setTexto] = useState(o.diagnostico ?? '');
  const [costo, setCosto] = useState(String(o.costoManoObra));
  const [error, setError] = useState<Record<string, string>>({});
  if (!editable) return <Tarjeta titulo="Diagnóstico"><Text style={o.diagnostico ? e.texto : e.nota}>{o.diagnostico ?? 'Inicie el trabajo para registrarlo.'}</Text></Tarjeta>;
  const cambio = texto.trim() !== (o.diagnostico ?? '') || costo !== String(o.costoManoObra);
  const guardar = () => { const r = trabajoOrdenEsquema.safeParse({ diagnostico: texto, costoManoObra: costo }); if (!r.success) return setError(erroresPorCampo(r.error)); if (!r.data.diagnostico) return setError({ diagnostico: 'Campo obligatorio' }); setError({}); setTexto(r.data.diagnostico); setCosto(String(r.data.costoManoObra)); encolar({ ordenId: o.id, tipo: 'trabajo', datos: { diagnostico: r.data.diagnostico, costoManoObra: r.data.costoManoObra } }); };
  return <Tarjeta titulo="Diagnóstico"><Campo rotulo="Qué se encontró" value={texto} onChangeText={setTexto} multiline maxLength={2000} error={error.diagnostico} /><Campo rotulo="Costo de mano de obra (COP)" value={costo} onChangeText={setCosto} keyboardType="number-pad" error={error.costoManoObra} /><Boton variante="secundario" texto={cambio ? 'Guardar diagnóstico' : 'Diagnóstico guardado'} disabled={!cambio} onPress={guardar} /></Tarjeta>;
}
function Actividades({ o, editable }: Parte) {
  const { encolar, cola, descartar } = useDatos();
  const [texto, setTexto] = useState('');
  const [minutos, setMinutos] = useState('30');
  const [error, setError] = useState<Record<string, string>>({});
  const agregar = () => { const r = actividadEsquema.safeParse({ descripcion: texto, minutos }); if (!r.success) return setError(erroresPorCampo(r.error)); encolar({ ordenId: o.id, tipo: 'actividad', datos: r.data }); setTexto(''); setError({}); };
  const quitar = (id: number, nombre: string) => confirmar('Quitar actividad', nombre, 'Quitar', () => { if (id > 0) return encolar({ ordenId: o.id, tipo: 'quitarActividad', datos: { actividadId: id } }); const op = operacionDeActividadLocal(cola, o.id, id); if (op) descartar(op); });
  return <Tarjeta titulo="Actividades realizadas">{o.actividades.map((a) => <View key={a.id} style={e.linea}><View style={{ flex: 1 }}><Text style={e.texto}>{a.descripcion}</Text><Text style={e.nota}>{a.minutos} min</Text></View>{editable && <BotonIcono icono="trash-outline" titulo={`Quitar ${a.descripcion}`} onPress={() => quitar(a.id, a.descripcion)} />}</View>)}{!o.actividades.length && <Text style={e.nota}>No hay actividades registradas.</Text>}
    {editable && <><Campo rotulo="Nueva actividad" value={texto} onChangeText={setTexto} maxLength={500} error={error.descripcion} /><Campo rotulo="Minutos" value={minutos} onChangeText={setMinutos} keyboardType="number-pad" error={error.minutos} /><Boton variante="secundario" icono="add" texto="Agregar actividad" onPress={agregar} /></>}</Tarjeta>;
}
function Checklist({ o, editable }: Parte) {
  const { encolar } = useDatos();
  const [cambios, setCambios] = useState<Record<number, Partial<ItemRespondido>>>({});
  const items = o.checklist!.items.map((i) => ({ ...i, ...cambios[i.itemId] }));
  const cambiar = (id: number, x: Partial<ItemRespondido>) => setCambios((a) => ({ ...a, [id]: { ...a[id], ...x } }));
  const guardar = () => { encolar({ ordenId: o.id, tipo: 'checklist', datos: { respuestas: items.filter((i) => cambios[i.itemId]).map((i) => ({ itemId: i.itemId, cumple: i.cumple, observacion: i.observacion })) } }); setCambios({}); };
  return <Tarjeta titulo={`Lista de chequeo: ${o.checklist!.nombre}`}>{items.map((i) => <View key={i.itemId} style={{ gap: 6, borderTopWidth: 1, borderTopColor: c.gris, paddingTop: 8 }}><Text style={e.texto}>{i.texto}{i.obligatorio ? ' *' : ''}</Text>
    <View accessibilityRole="radiogroup" style={{ flexDirection: 'row', gap: 8 }}>{([[true, 'Cumple', 'checkmark'], [false, 'No cumple', 'close']] as const).map(([v, t, icono]) => { const si = i.cumple === v; return <Pressable key={t} disabled={!editable} accessibilityRole="radio" accessibilityState={{ checked: si, disabled: !editable }} accessibilityLabel={`${i.texto}: ${t}`} onPress={() => cambiar(i.itemId, { cumple: v })} style={{ flex: 1, minHeight: 44, flexDirection: 'row', gap: 6, alignItems: 'center', justifyContent: 'center', borderRadius: 8, borderWidth: 1, borderColor: si ? c.marca : c.borde, backgroundColor: si ? c.marca : c.blanco, opacity: editable || si ? 1 : 0.5 }}><Ionicons name={icono} size={18} color={si ? c.blanco : c.suave} /><Text style={{ color: si ? c.blanco : c.tinta, fontWeight: '600' }}>{t}</Text></Pressable>; })}</View>
    {(editable ? i.cumple === false || !!i.observacion : !!i.observacion) && <Campo rotulo="Observación" editable={editable} value={i.observacion ?? ''} onChangeText={(t) => cambiar(i.itemId, { observacion: t || null })} maxLength={300} />}</View>)}
    {editable && <Boton variante="secundario" texto={Object.keys(cambios).length ? 'Guardar lista' : 'Lista guardada'} disabled={!Object.keys(cambios).length} onPress={guardar} />}</Tarjeta>;
}
function Repuestos({ o, editable }: Parte) {
  const { encolar, repuestos } = useDatos();
  const [abierto, setAbierto] = useState(false);
  const [buscar, setBuscar] = useState('');
  const [elegido, setElegido] = useState<number | null>(null);
  const [cantidad, setCantidad] = useState('1');
  const r = repuestos.find((x) => x.id === elegido);
  const n = Number(cantidad);
  const cerrar = () => { setAbierto(false); setElegido(null); setCantidad('1'); setBuscar(''); };
  const usar = () => { encolar({ ordenId: o.id, tipo: 'repuesto', datos: { repuestoId: r!.id, cantidad: n, nombre: r!.nombre, codigo: r!.codigo, unidad: r!.unidad, costoUnitario: Number(r!.costoUnitario) } }); cerrar(); };
  return <Tarjeta titulo="Repuestos usados">{o.repuestos.map((x) => <View key={x.repuestoId} style={e.linea}><Text style={[e.texto, { flex: 1 }]}>{x.nombre}</Text><Text style={e.texto}>× {x.cantidad}</Text></View>)}{!o.repuestos.length && <Text style={e.nota}>No se han usado repuestos.</Text>}{editable && <Boton variante="secundario" icono="cube-outline" texto="Usar repuesto" onPress={() => setAbierto(true)} />}
    {abierto && <Hoja titulo="Usar repuesto" alCerrar={cerrar}>{r ? <><Text style={e.texto}>{r.nombre}{'\n'}<Text style={e.nota}>Existencias en la última sincronización: {r.existencias}</Text></Text><Campo rotulo="Cantidad" value={cantidad} onChangeText={setCantidad} keyboardType="number-pad" error={Number.isInteger(n) && n > 0 ? (n > r.existencias ? 'Supera las existencias conocidas' : undefined) : 'Escriba un número mayor que cero'} /><Boton texto="Usar en la orden" disabled={!Number.isInteger(n) || n < 1 || n > r.existencias} onPress={usar} /><Boton variante="texto" texto="Elegir otro" onPress={() => setElegido(null)} /></>
      : <><Campo rotulo="Buscar" value={buscar} onChangeText={setBuscar} placeholder="Nombre o código" /><ScrollView style={{ maxHeight: 280 }} keyboardShouldPersistTaps="handled">{repuestos.filter((x) => `${x.nombre} ${x.codigo}`.toLowerCase().includes(buscar.trim().toLowerCase())).map((x) => <Pressable key={x.id} accessibilityRole="button" disabled={!x.existencias} onPress={() => setElegido(x.id)} style={[e.linea, { minHeight: 48, opacity: x.existencias ? 1 : 0.5 }]}><Text style={[e.texto, { flex: 1 }]}>{x.nombre}</Text><Text style={e.nota}>Hay {x.existencias}</Text></Pressable>)}{!repuestos.length && <Text style={e.nota}>La lista de repuestos se descargará al sincronizar.</Text>}</ScrollView></>}</Hoja>}</Tarjeta>;
}
function Evidencias({ o, editable }: Parte) {
  const { encolar, cola, descartar } = useDatos();
  const [error, setError] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const total = o.evidencias.length + o.fotosLocales.length;
  const tomar = async (origen: 'camara' | 'galeria') => {
    setError('');
    if (origen === 'camara') { const p = await ImagePicker.requestCameraPermissionsAsync(); if (!p.granted) { if (!p.canAskAgain) void Linking.openSettings(); return setError('Permita el uso de la cámara para tomar fotos.'); } }
    setOcupado(true);
    try {
      const op: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], quality: 1, exif: false };
      const r = await (origen === 'camara' ? ImagePicker.launchCameraAsync(op) : ImagePicker.launchImageLibraryAsync(op));
      const a = r.canceled ? undefined : r.assets[0];
      if (a) { // igual que en la web: máximo 1600 px y JPEG
        const m = ImageManipulator.manipulate(a.uri);
        if (Math.max(a.width, a.height) > 1600) m.resize(a.width >= a.height ? { width: 1600 } : { height: 1600 });
        const final = await (await m.renderAsync()).saveAsync({ format: SaveFormat.JPEG, compress: 0.8 });
        encolar({ ordenId: o.id, tipo: 'evidencia', datos: { uri: await conservarFoto(final.uri, randomUUID()) } });
      }
    } catch { setError('No se pudo guardar la foto. Intente de nuevo.'); }
    setOcupado(false);
  };
  return <Tarjeta titulo="Evidencias"><Text style={e.nota}>{total ? `Fotos en el servidor: ${o.evidencias.length}. En el teléfono, sin enviar: ${o.fotosLocales.length}.` : 'No hay fotos de evidencia.'}</Text>
    <Fila>{o.fotosLocales.map((f) => <Pressable key={f.id} accessibilityRole="button" accessibilityLabel="Quitar foto sin enviar" onPress={() => confirmar('Quitar foto', 'La foto todavía no se ha enviado.', 'Quitar', () => { const op = cola.find((x) => x.id === f.id); if (op) descartar(op); })}><Image source={{ uri: f.uri }} style={{ width: 88, height: 88, borderRadius: 8 }} /></Pressable>)}</Fila>{!!error && <Aviso>{error}</Aviso>}
    {editable && total < 12 && <View style={{ flexDirection: 'row', gap: 8 }}><Boton ancho variante="secundario" icono="camera-outline" texto="Tomar foto" cargando={ocupado} onPress={() => void tomar('camara')} /><Boton ancho variante="secundario" icono="images-outline" texto="Galería" disabled={ocupado} onPress={() => void tomar('galeria')} /></View>}</Tarjeta>;
}
