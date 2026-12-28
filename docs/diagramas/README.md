# Diagramas

Cada diagrama tiene su fuente en Mermaid (`.mmd`) y las imágenes en PNG y SVG. Después de cambiar una fuente o el esquema de la base, ejecute `npm run documentos`. El entidad-relación se genera desde `schema.prisma`.

| Diagrama | Qué muestra |
|---|---|
| [Arquitectura](arquitectura.png) | Los tres clientes, la API y la base central |
| [Componentes](componentes.png) | Módulos internos y dependencias |
| [Despliegue](despliegue.png) | Servidor, Caddy, servicio y copias |
| [Entidad-relación](entidad-relacion.png) | Tablas y relaciones ([SVG para ampliar](entidad-relacion.svg)) |
| [Casos de uso](casos-de-uso.png) | Qué puede hacer cada rol |
| [Secuencia de una orden](secuencia-orden.png) | De la falla reportada al cierre |
| [Estados de una orden](estados-orden.png) | Cambios permitidos y quién los hace |
