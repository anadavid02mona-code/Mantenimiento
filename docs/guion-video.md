# Guion del video (4:30)

El guion está dividido en cuatro voces, una por integrante. **El enunciado exige que los cuatro aparezcan con la cámara activa** y que el video no pase de 5 minutos. Antes de grabar: datos de demostración cargados, sesión iniciada en las tres aplicaciones, el teléfono en modo de compartir pantalla y un equipo con el QR impreso o abierto en otra pantalla. No muestren contraseñas.

| Tiempo | Voz | En pantalla | Qué decir |
|---|---|---|---|
| 0:00 – 0:25 | 1 | Tablero de la web | "Presentamos SIGTEC, un sistema para llevar el control de los equipos de cómputo: qué equipos hay, qué fallas tienen, quién las atiende y cuándo toca el próximo mantenimiento. Lo usan cuatro roles: administrador, supervisor, técnico y usuario." |
| 0:25 – 1:00 | 1 | Diagrama de arquitectura | "La arquitectura es cliente-servidor. Hay tres clientes, web, escritorio y móvil, y una sola API REST con una base PostgreSQL. Ningún cliente toca la base directamente, así que las reglas y los permisos se cumplen siempre en el servidor." |
| 1:00 – 1:30 | 2 | Diagrama de componentes | "La API está organizada por capas: la ruta revisa el permiso y los datos, el controlador los pasa, el servicio aplica las reglas y el repositorio consulta la base. El paquete compartido tiene las validaciones y los estados, y lo usan las cuatro partes." |
| 1:30 – 2:15 | 2 | Web: el usuario reporta una falla. El supervisor pulsa *Crear orden* y asigna técnico | "Un usuario reporta que su equipo se apaga. Al supervisor le llega un aviso, convierte el reporte en una orden y la asigna. La orden pasa a Asignada." |
| 2:15 – 3:15 | 3 | Móvil en modo avión: escanear QR, iniciar, diagnóstico, repuesto, foto, firma, finalizar. Después, quitar el modo avión | "El técnico escanea el QR y encuentra su orden. Está sin conexión, y aun así registra el diagnóstico, el repuesto, la foto y la firma. Todo queda en una cola en el teléfono. Al volver la señal se envía en orden, y cada cambio lleva un identificador para no aplicarse dos veces." |
| 3:15 – 3:50 | 4 | Escritorio: *Permitir y detectar*, registrar. Abrir la orden recién finalizada | "La aplicación de escritorio pide permiso, lee el procesador, la memoria, el disco y el serial, y registra el equipo sin escribir nada. Aquí también aparece la orden que se acaba de atender en el móvil." |
| 3:50 – 4:15 | 4 | Web: cerrar la orden, abrir el informe PDF y volver al tablero | "El supervisor revisa las evidencias y la firma, cierra la orden y descarga el informe. El tablero se actualiza." |
| 4:15 – 4:30 | 1 | GitHub: carpetas y Releases | "El código, los instaladores, los diagramas y el script de la base están en el repositorio. Gracias." |

Consejos: ensayen con cronómetro. Graben cada bloque por separado. Tengan ya creado un reporte de respaldo por si falla la conexión.
