# Guía de estudio

## Las decisiones, en palabras sencillas

- **¿Por qué una sola API?** Si cada aplicación tuviera sus propias reglas, tarde o temprano no coincidirían. Con una sola, la regla "no se cierra una orden sin firma" se escribe una vez.
- **¿Por qué PostgreSQL?** Los datos están muy relacionados (equipo, orden, repuesto, persona) y se necesitan transacciones. Además, la propia base rechaza valores imposibles, como existencias negativas.
- **¿Por qué TypeScript en todo?** El grupo aprende un solo lenguaje, y las validaciones se comparten entre servidor y clientes.
- **¿Por qué React, Electron y React Native?** Los tres usan la misma forma de construir pantallas. El escritorio reutiliza varias pantallas de la web; el móvil tiene las suyas, porque el trabajo del técnico es distinto.
- **¿Por qué el móvil guarda una cola?** Un técnico puede estar en un sótano sin señal. En vez de guardar "cómo quedó la orden", se guarda "qué hizo", y eso se envía en orden cuando se puede.
- **¿Por qué el técnico finaliza y el administrador cierra?** Son dos responsabilidades: una persona hace el trabajo y otra lo revisa.

## Dónde está cada cosa

| Si preguntan por... | Abra |
|---|---|
| Estados de la orden | `packages/shared/src/ordenes.ts` |
| Validaciones | `packages/shared/src/esquemas.ts` |
| Permisos | `apps/api/src/nucleo/ruta.ts` y los archivos `*.rutas.ts` |
| Inicio de sesión | `apps/api/src/modulos/auth/auth.servicio.ts` |
| Inventario | `apps/api/src/modulos/repuestos/repuestos.servicio.ts` |
| Preventivos | `apps/api/src/modulos/programaciones/programaciones.servicio.ts` |
| Trabajo sin conexión | `apps/mobile/src/nucleo/` |
| Detección del computador | `apps/desktop/src/principal/deteccion.ts` |
| Tablas | `apps/api/prisma/schema.prisma` |

## 15 preguntas que puede hacer el profesor

1. **¿Qué tipo de arquitectura es?** Cliente-servidor, con una API REST por capas: rutas, controladores, servicios y repositorios. No son microservicios: es un solo servidor dividido en módulos, algo más simple de mantener para este tamaño.
2. **¿Qué pasa si alguien cambia la página para ver un botón de administrador?** Puede ver el botón, pero la API revisa el rol en cada petición y responde 403. Hay una prueba automática que recorre todas las rutas con cada rol.
3. **¿Cómo guardan las contraseñas?** No se guardan. Se guarda un resumen hecho con Argon2, que no se puede revertir y es lento a propósito para dificultar los ataques.
4. **¿Qué es un JWT y cuánto dura?** Un texto firmado por el servidor que identifica la sesión. Dura 15 minutos. Se renueva con otro token que cambia en cada uso y que se puede anular al salir.
5. **¿Cómo evitan que dos técnicos usen el último repuesto?** La transacción bloquea la fila del repuesto. El segundo espera, lee el valor ya actualizado y recibe "existencias insuficientes". Además, la base prohíbe existencias negativas.
6. **¿Qué ocurre si el móvil envía dos veces el mismo cambio?** Cada cambio tiene un identificador único. La API lo reconoce y devuelve la respuesta anterior sin repetir nada.
7. **¿Y si, mientras el técnico estaba sin conexión, el administrador canceló la orden?** La API rechaza los cambios porque ese estado no los permite. El móvil muestra el motivo y el técnico decide si los descarta. El servidor siempre tiene la última palabra.
8. **¿Cómo evitan preventivos duplicados?** La programación se bloquea mientras se procesa, y la base exige que programación y fecha sean únicas. Aunque la tarea corra dos veces, hay una sola orden por ciclo.
9. **¿Qué pasa con un preventivo mensual que cae el 31?** Se guarda el día original. En febrero usa el último día del mes y en marzo vuelve al 31.
10. **¿Cómo evitan la inyección SQL?** Prisma envía los valores separados de la consulta (consultas parametrizadas). Además, zod valida cada dato antes de llegar ahí.
11. **¿El escritorio es solo la web en una ventana?** No. Comparte algunas pantallas, pero tiene su proceso principal: detecta el hardware, guarda la sesión cifrada con Windows y muestra avisos del sistema. Un navegador no puede leer el serial del equipo.
12. **¿Por qué es seguro el Electron?** La ventana no tiene Node, está aislada y solo puede llamar funciones concretas del puente. El token nunca llega a la ventana.
13. **¿Qué probaron?** Autenticación, permisos, cambios de estado, inventario, preventivos y la cola del móvil con pruebas automáticas. También un recorrido completo entre web y móvil sin conexión, y otro con la aplicación de escritorio real.
14. **¿Está normalizada la base?** Sí: cada dato vive en una tabla y se relaciona por llaves. Hay dos repeticiones a propósito: el costo del repuesto se copia en cada movimiento, para que cambiar el precio no altere órdenes viejas, y las existencias se guardan en el repuesto junto al saldo de cada movimiento, para consultarlas rápido.
15. **¿Qué mejorarían?** Notificaciones push en el teléfono, versión para iPhone, guardar las fotos en un almacenamiento externo y certificado comercial para el instalador de Windows.

## Errores que tenía el módulo original

Sirven para explicar por qué hay pruebas: la frecuencia por semanas no funcionaba, un preventivo del 31 se corría de mes, se aceptaban costos negativos, un trabajo terminado podía aparecer como vencido, la generación automática marcaba el trabajo como hecho y un doble clic creaba duplicados.
