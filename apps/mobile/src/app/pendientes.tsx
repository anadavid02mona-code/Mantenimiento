import { numeroOrden } from '@mantenimiento/shared';
import { FlatList, Text } from 'react-native';
import { EstadoConexion } from '../componentes/EstadoConexion';
import { Boton, Fila, Tarjeta, Vacio, confirmar, e, fechaHora } from '../componentes/ui';
import { NOMBRE, type Operacion } from '../nucleo/cola';
import { useDatos } from '../nucleo/datos';
import { c } from '../tema';

const resumen = (o: Operacion) => (o.tipo === 'actividad' ? o.datos.descripcion : o.tipo === 'repuesto' ? `${o.datos.nombre} × ${o.datos.cantidad}` : o.tipo === 'trabajo' ? o.datos.diagnostico : o.tipo === 'firma' ? o.datos.recibidoPor : '');
export default function Pendientes() {
  const { cola, descartar, reintentar } = useDatos();
  return <FlatList data={cola} keyExtractor={(o) => o.id} contentContainerStyle={e.pantalla} ListHeaderComponent={<EstadoConexion />} ListEmptyComponent={<Vacio icono="cloud-done-outline" texto="Todos los cambios están enviados." />} renderItem={({ item: o }) => (
    <Tarjeta><Text style={e.titulo}>{NOMBRE[o.tipo]} · {numeroOrden(o.ordenId)}</Text><Text style={e.nota}>{fechaHora(o.creadaEn)}</Text>{!!resumen(o) && <Text style={e.texto}>{resumen(o)}</Text>}{o.error && <Text style={{ color: c.rojo }}>{o.error}</Text>}
      <Fila>{o.error && <Boton texto="Reintentar" onPress={() => reintentar(o)} />}<Boton variante="secundario" texto="Descartar" onPress={() => confirmar('Descartar cambio', 'Se borrará de este teléfono y no se enviará.', 'Descartar', () => descartar(o))} /></Fila></Tarjeta>)} />;
}
