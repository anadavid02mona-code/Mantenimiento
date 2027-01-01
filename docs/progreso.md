# Estado del proyecto

Actualizado el 1 de enero de 2027.

## Terminado y comprobado

| Parte | Cómo se comprobó |
|---|---|
| API | 41 pruebas automáticas sobre PostgreSQL real |
| Código compartido | 8 pruebas |
| Web | Recorrido con navegador real como usuario y como supervisor; las 13 páginas revisadas a 375 px |
| Escritorio | 3 pruebas y un recorrido con la aplicación empaquetada: detección del equipo, inventario, órdenes y sesión cifrada |
| Móvil | 9 pruebas y un recorrido de una orden sin conexión, hecho con la versión de navegador de la misma aplicación |
| Instalador `.exe` | Generado en Windows 11; el ejecutable que contiene se probó, la instalación paso a paso no |
| Instaladores 1.1.0 | Publicados en la Release; la suma SHA-256 de ambos coincide. El APK 1.0.0 se instaló y abrió en un emulador con Android 14 |
| Despliegue | Versión 1.1.0. <https://aca-mantenimiento.raizclara.com> responde por HTTPS; la API se reinicia sola si se cae; los otros sitios del servidor siguen igual |
| Script SQL | Produce la misma estructura que las migraciones |
| Copias de seguridad | Copia hecha y restaurada en local; en el servidor corre cada día a las 2:30 |
| Instalación desde cero | Repositorio clonado e instalado con los pasos del README |

## Pendiente

- Entrar en el dominio con cada rol.
- Probar el `.apk` en un teléfono: cámara, QR, fotos, firma con el dedo y modo avión.
- Instalar el `.exe` paso a paso en Windows.
- Grabar el video.

## Decisiones

- El producto se llama SIGTEC. Los identificadores internos (paquete de Android, servicio y rutas del servidor) conservan "mantenimiento" para poder actualizar lo ya instalado.
- Se cambió el módulo original por una API con tres clientes, porque el original no separaba reglas y pantallas.
- El escritorio reutiliza pantallas de la web; el móvil tiene las suyas.
- El móvil guarda acciones en una cola, no copias completas de la orden.
- Las cuentas de demostración tienen contraseñas al azar.
