# Guía del video de sustentación

## Lo que exige el profesor

- Máximo **5 minutos**. El guion dura 4:40.
- **Los cuatro integrantes con la cámara activa.** Mantengan las cuatro cámaras visibles todo el video.
- Explicar el **modelo**, el **tipo de arquitectura** y la **relación modular**.
- Demostrar el sistema funcionando en los **tres entornos**: web, escritorio y móvil.
- Enlace con permiso de visualización, puesto en la sección 2.4 del documento.

De este video sale la nota de sustentación.

## Guion

| Tiempo | Integrante | En pantalla | Qué decir |
|---|---|---|---|
| 0:00 – 0:25 | 1 | Tablero de la web | "Somos [nombres] y presentamos SIGTEC, un sistema para gestionar el mantenimiento de equipos tecnológicos. Tiene una web, un programa de escritorio y una aplicación móvil." |
| 0:25 – 1:00 | 1 | Fig. 1 del documento | "**El modelo** es C4, que describe el sistema por niveles: contexto, contenedores, componentes y código. Aquí están los contenedores: tres aplicaciones, una API y una base de datos." |
| 1:00 – 1:35 | 2 | Fig. 1 del documento | "**El tipo de arquitectura** es cliente-servidor. El servidor es un monolito modular por capas: un solo programa dividido en módulos. Es fácil de instalar y mantener; a cambio, si se detiene, se afectan todos los módulos." |
| 1:35 – 2:05 | 2 | Fig. 2 del documento | "**La relación modular**: las aplicaciones piden los datos a la API. Cada petición pasa por ruta, controlador, servicio y repositorio. El paquete compartido tiene las validaciones y los estados que usan todas." |
| 2:05 – 2:45 | 3 | **Web**: crear una orden y asignarla al técnico | "El supervisor crea la orden y la asigna. Queda guardada en la base central." |
| 2:45 – 3:35 | 3 | **Móvil** en modo avión: iniciar, diagnóstico, foto, firma y finalizar. Quitar el modo avión | "El técnico la atiende sin conexión. Todo queda en una cola y se envía cuando vuelve la señal." |
| 3:35 – 4:10 | 4 | **Escritorio**: *Permitir y detectar*; abrir la orden finalizada | "El escritorio detecta las características del computador. Aquí también aparece la orden que se atendió en el móvil." |
| 4:10 – 4:40 | 4 | **Web**: cerrar la orden. Repositorio en GitHub | "El supervisor revisa las evidencias y cierra la orden. El código y los instaladores están en el repositorio. Gracias." |

## Antes de grabar

1. Hagan una videollamada con las cuatro cámaras encendidas, compartan la pantalla y graben.
2. Muestren el teléfono en el computador o frente a la cámara.
3. Entren antes a las tres aplicaciones. No muestren contraseñas.
4. Dejen lista una orden ya asignada, por si falla la conexión.
5. Ensayen una vez con cronómetro.

## Al terminar

1. Suban el video a YouTube como **No listado**, o a Drive con **Cualquier persona con el enlace**.
2. Abran el enlace en una ventana privada para comprobar que se ve.
3. Peguen el enlace en la sección 2.4 del documento.
