# Explicación del código

## 1. Arquitectura

Es una arquitectura **cliente-servidor** con una API REST organizada **por capas**. Hay tres clientes y un solo servidor: ninguno se conecta directo a la base de datos. Por eso los permisos y las reglas se cumplen igual sin importar desde dónde llegue la petición.

![Arquitectura](diagramas/arquitectura.png)

El repositorio es un monorepo. `packages/shared` contiene lo que todos necesitan igual: las validaciones, los estados de la orden y el cliente HTTP. Así, si cambia una regla, cambia en un solo archivo.

## 2. La API (`apps/api`)

Cada módulo (`equipos`, `ordenes`, `repuestos`...) tiene cuatro archivos, uno por capa:

| Capa | Responsabilidad |
|---|---|
| Rutas | Dirección, quién puede usarla y qué datos acepta |
| Controlador | Pasa los datos de la petición al servicio |
| Servicio | Reglas de negocio |
| Repositorio | Consultas a la base con Prisma |

En la ruta es obligatorio declarar el acceso, de modo que no se puede olvidar. De esta misma declaración sale la documentación de `/api/docs`.

```ts
// apps/api/src/modulos/ordenes/ordenes.rutas.ts
m.ruta('post', '/:id/estado', { resumen: 'Cambiar estado', acceso: PERSONAL, cuerpo: estadoOrdenEsquema }, c.cambiarEstado);
```

El flujo de la orden es una **máquina de estados**: una tabla que dice a qué estado se puede pasar y con qué rol. Lo que no está en la tabla está prohibido. `PERSONAL` son el administrador, el supervisor y el técnico; `GESTION`, solo los dos primeros.

```ts
// packages/shared/src/ordenes.ts
EN_PROCESO: { EN_ESPERA_REPUESTO: PERSONAL, FINALIZADA: PERSONAL, CANCELADA: GESTION },
FINALIZADA: { CERRADA: GESTION, EN_PROCESO: GESTION },
CERRADA: {},
```

Todo cambio importante ocurre dentro de una transacción: se guarda completo o no se guarda. El inventario, por ejemplo, bloquea la fila del repuesto antes de restar, y así dos técnicos no pueden usar la última unidad a la vez.

```ts
// apps/api/src/modulos/repuestos/repuestos.servicio.ts
const saldo = r.existencias + cambio;
if (saldo < 0) throw conflicto(`Existencias insuficientes de ${r.nombre}: hay ${r.existencias}`);
```

Cada hora el servidor genera las órdenes preventivas cercanas y avisa los vencimientos. La base exige que la pareja (programación, fecha) sea única, por lo que repetir la tarea no crea órdenes duplicadas.

**Seguridad.** Las contraseñas se guardan con Argon2. El acceso dura 15 minutos y se renueva con un token que cambia en cada uso; si alguien usa uno viejo, la sesión se cierra. Tras 5 intentos fallidos la cuenta se bloquea 15 minutos. Las imágenes se validan por su contenido y tamaño, no solo por el nombre.

## 3. La web (`apps/web`)

Aplicación React de una sola página. `paginas` tiene una pantalla por módulo y `componentes` las piezas repetidas: tabla, formulario, ventana y avisos. React Query pide los datos, los guarda un momento y los vuelve a pedir después de cada cambio, para que el tablero y las listas no se contradigan.

```tsx
// apps/web/src/paginas/Solicitudes.tsx
const q = useQuery({ queryKey: ['solicitudes', filtros], queryFn: () => api.obtener<Pagina<Solicitud>>(`/api/solicitudes${consulta(filtros)}`), placeholderData: keepPreviousData });
```

Los filtros viven en la dirección de la página: se pueden compartir y se conservan al volver atrás. Ocultar un botón según el rol es solo comodidad; quien decide es la API.

## 4. El escritorio (`apps/desktop`)

Electron tiene dos procesos. La **ventana** muestra las pantallas y no tiene acceso al sistema. El **proceso principal** guarda la sesión cifrada con la cuenta de Windows, habla con la API y lee el hardware. Entre los dos solo hay un puente con funciones concretas.

```ts
// apps/desktop/src/principal/principal.ts
const segura = { contextIsolation: true, nodeIntegration: false, sandbox: true };
```

Su función propia es detectar el computador. Pregunta primero, consulta Windows con una orden fija de solo lectura y limpia el resultado, porque algunos fabricantes escriben textos de relleno en vez del serial.

```ts
// apps/desktop/src/principal/deteccion.ts
const serial = util(l.serial) || util(l.serialPlaca) || (/^(0|f|-)+$/i.test(uuid) ? '' : uuid);
if (!serial) throw new Error('Este computador no informa un número de serie. Regístrelo a mano en Equipos.');
```

Reutiliza de la web las pantallas de equipos, órdenes y solicitudes. Al compilar, `lib/api` se reemplaza por una versión que envía las peticiones por el puente.

## 5. El móvil (`apps/mobile`)

Hecho con React Native y Expo. Al sincronizar descarga las órdenes abiertas del técnico y las guarda en SQLite. Lo que el técnico hace no se envía directo: entra a una **cola** en el teléfono. La pantalla muestra la orden del servidor con los cambios de la cola aplicados encima.

```ts
// apps/mobile/src/nucleo/sincronizar.ts
const op = cola.find((o) => !detenidas.has(o.ordenId) && !intentadas.has(o.id));
if (!op) return 'completa';
```

La cola se envía en orden. Si se pierde la señal, se detiene y sigue después. Si la API rechaza un cambio, por ejemplo porque ya no hay repuesto, el técnico ve el motivo y decide si reintenta o descarta; los cambios siguientes de esa orden esperan.

Cada cambio viaja con un identificador único (`Idempotency-Key`). Si el teléfono no recibió la respuesta y lo envía otra vez, la API reconoce el identificador y devuelve la respuesta anterior en vez de repetir la operación.

## 6. Cómo se comunican

Los tres clientes usan `crearCliente`, de `packages/shared/src/cliente.ts`. Agrega el acceso a cada petición y, si venció, lo renueva una vez y repite. Solo cambia dónde se guarda el token de renovación:

| Cliente | Dónde |
|---|---|
| Web | Cookie `httpOnly`, que JavaScript no puede leer |
| Escritorio | Archivo cifrado con DPAPI de Windows |
| Móvil | SecureStore, protegido por Android |

Los errores tienen siempre la misma forma: `{ codigo, mensaje, campos }`. Con `campos`, el formulario muestra cada error junto al dato que lo causó.

## 7. Límite conocido

La respuesta de una petición idempotente se guarda justo después de aplicar el cambio. Si el servidor se apagara en ese instante, un reenvío hecho pasado un minuto podría repetir la operación. Es muy poco probable, y para eliminarlo habría que guardar las dos cosas en la misma transacción.
