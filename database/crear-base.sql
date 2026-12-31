-- SIGTEC: creación completa de la base de datos (PostgreSQL 14 o superior).
-- Archivo generado con "npm run documentos" a partir de las migraciones; no lo edite a mano.
-- Uso: createdb mantenimiento && psql -v ON_ERROR_STOP=1 -d mantenimiento -f database/crear-base.sql
BEGIN;

-- Migración 20261228165528_inicial
-- CreateEnum
CREATE TYPE "Rol" AS ENUM ('ADMINISTRADOR', 'TECNICO', 'USUARIO');

-- CreateEnum
CREATE TYPE "EstadoEquipo" AS ENUM ('OPERATIVO', 'EN_MANTENIMIENTO', 'FUERA_DE_SERVICIO', 'DADO_DE_BAJA');

-- CreateEnum
CREATE TYPE "TipoOrden" AS ENUM ('PREVENTIVO', 'CORRECTIVO');

-- CreateEnum
CREATE TYPE "Prioridad" AS ENUM ('BAJA', 'MEDIA', 'ALTA', 'CRITICA');

-- CreateEnum
CREATE TYPE "EstadoOrden" AS ENUM ('PENDIENTE', 'ASIGNADA', 'EN_PROCESO', 'EN_ESPERA_REPUESTO', 'FINALIZADA', 'CERRADA', 'CANCELADA');

-- CreateEnum
CREATE TYPE "EstadoSolicitud" AS ENUM ('PENDIENTE', 'CONVERTIDA', 'RECHAZADA');

-- CreateEnum
CREATE TYPE "UnidadFrecuencia" AS ENUM ('DIAS', 'SEMANAS', 'MESES', 'ANIOS');

-- CreateEnum
CREATE TYPE "TipoMovimiento" AS ENUM ('ENTRADA', 'SALIDA', 'DEVOLUCION', 'AJUSTE');

-- CreateEnum
CREATE TYPE "CategoriaArchivo" AS ENUM ('FOTO_EQUIPO', 'EVIDENCIA', 'FIRMA');

-- CreateTable
CREATE TABLE "usuario" (
    "id" SERIAL NOT NULL,
    "nombre" VARCHAR(120) NOT NULL,
    "correo" VARCHAR(150) NOT NULL,
    "clave_hash" TEXT NOT NULL,
    "rol" "Rol" NOT NULL,
    "telefono" VARCHAR(30),
    "area_id" INTEGER,
    "activo" BOOLEAN NOT NULL DEFAULT true,
    "intentos_fallidos" INTEGER NOT NULL DEFAULT 0,
    "bloqueado_hasta" TIMESTAMP(3),
    "creado_en" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "usuario_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sesion" (
    "id" UUID NOT NULL,
    "usuario_id" INTEGER NOT NULL,
    "token_hash" TEXT NOT NULL,
    "token_anterior" TEXT,
    "rotado_en" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "cliente" VARCHAR(20) NOT NULL,
    "expira_en" TIMESTAMP(3) NOT NULL,
    "revocada_en" TIMESTAMP(3),
    "creado_en" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "sesion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "recuperacion_clave" (
    "id" SERIAL NOT NULL,
    "usuario_id" INTEGER NOT NULL,
    "token_hash" TEXT NOT NULL,
    "expira_en" TIMESTAMP(3) NOT NULL,
    "usado_en" TIMESTAMP(3),

    CONSTRAINT "recuperacion_clave_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sede" (
    "id" SERIAL NOT NULL,
    "nombre" VARCHAR(100) NOT NULL,
    "ciudad" VARCHAR(80) NOT NULL,
    "direccion" VARCHAR(200),
    "activo" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "sede_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "area" (
    "id" SERIAL NOT NULL,
    "nombre" VARCHAR(100) NOT NULL,
    "sede_id" INTEGER NOT NULL,
    "activo" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "area_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "tipo_equipo" (
    "id" SERIAL NOT NULL,
    "nombre" VARCHAR(60) NOT NULL,

    CONSTRAINT "tipo_equipo_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "equipo" (
    "id" SERIAL NOT NULL,
    "codigo" VARCHAR(30) NOT NULL,
    "serial" VARCHAR(80) NOT NULL,
    "qr_token" UUID NOT NULL,
    "tipo_id" INTEGER NOT NULL,
    "marca" VARCHAR(60) NOT NULL,
    "modelo" VARCHAR(80) NOT NULL,
    "cpu" VARCHAR(120),
    "ram_gb" INTEGER,
    "disco_gb" INTEGER,
    "sistema_operativo" VARCHAR(100),
    "responsable_id" INTEGER,
    "area_id" INTEGER NOT NULL,
    "estado" "EstadoEquipo" NOT NULL DEFAULT 'OPERATIVO',
    "fecha_compra" DATE,
    "garantia_hasta" DATE,
    "observaciones" VARCHAR(1000),
    "creado_en" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "actualizado_en" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "equipo_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "archivo" (
    "id" UUID NOT NULL,
    "categoria" "CategoriaArchivo" NOT NULL,
    "nombre" VARCHAR(200) NOT NULL,
    "mime" VARCHAR(60) NOT NULL,
    "tamano" INTEGER NOT NULL,
    "equipo_id" INTEGER,
    "orden_id" INTEGER,
    "subido_por_id" INTEGER NOT NULL,
    "creado_en" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "archivo_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "orden" (
    "id" SERIAL NOT NULL,
    "tipo" "TipoOrden" NOT NULL,
    "prioridad" "Prioridad" NOT NULL DEFAULT 'MEDIA',
    "estado" "EstadoOrden" NOT NULL DEFAULT 'PENDIENTE',
    "titulo" VARCHAR(150) NOT NULL,
    "descripcion" VARCHAR(2000) NOT NULL,
    "equipo_id" INTEGER NOT NULL,
    "tecnico_id" INTEGER,
    "creada_por_id" INTEGER,
    "solicitud_id" INTEGER,
    "programacion_id" INTEGER,
    "fecha_programada" DATE,
    "plantilla_id" INTEGER,
    "fecha_limite" DATE,
    "creada_en" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "iniciada_en" TIMESTAMP(3),
    "finalizada_en" TIMESTAMP(3),
    "cerrada_en" TIMESTAMP(3),
    "diagnostico" VARCHAR(2000),
    "costo_mano_obra" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "recibido_por" VARCHAR(120),
    "actualizada_en" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "orden_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "historial_orden" (
    "id" SERIAL NOT NULL,
    "orden_id" INTEGER NOT NULL,
    "desde" "EstadoOrden",
    "hacia" "EstadoOrden" NOT NULL,
    "comentario" VARCHAR(500),
    "usuario_id" INTEGER,
    "creado_en" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "historial_orden_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "actividad_orden" (
    "id" SERIAL NOT NULL,
    "orden_id" INTEGER NOT NULL,
    "descripcion" VARCHAR(500) NOT NULL,
    "minutos" INTEGER NOT NULL DEFAULT 0,
    "usuario_id" INTEGER NOT NULL,
    "creado_en" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "actividad_orden_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "plantilla_checklist" (
    "id" SERIAL NOT NULL,
    "nombre" VARCHAR(120) NOT NULL,
    "tipo_equipo_id" INTEGER NOT NULL,
    "activo" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "plantilla_checklist_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "item_checklist" (
    "id" SERIAL NOT NULL,
    "plantilla_id" INTEGER NOT NULL,
    "posicion" INTEGER NOT NULL,
    "texto" VARCHAR(200) NOT NULL,
    "obligatorio" BOOLEAN NOT NULL DEFAULT true,
    "activo" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "item_checklist_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "respuesta_checklist" (
    "orden_id" INTEGER NOT NULL,
    "item_id" INTEGER NOT NULL,
    "cumple" BOOLEAN,
    "observacion" VARCHAR(300),

    CONSTRAINT "respuesta_checklist_pkey" PRIMARY KEY ("orden_id","item_id")
);

-- CreateTable
CREATE TABLE "programacion" (
    "id" SERIAL NOT NULL,
    "grupo" UUID,
    "nombre" VARCHAR(150) NOT NULL,
    "descripcion" VARCHAR(1000) NOT NULL,
    "equipo_id" INTEGER NOT NULL,
    "tecnico_id" INTEGER,
    "plantilla_id" INTEGER,
    "frecuencia_valor" INTEGER NOT NULL,
    "frecuencia_unidad" "UnidadFrecuencia" NOT NULL,
    "dia_ancla" INTEGER NOT NULL,
    "proxima_fecha" DATE NOT NULL,
    "anticipacion_dias" INTEGER NOT NULL DEFAULT 7,
    "activa" BOOLEAN NOT NULL DEFAULT true,
    "creada_en" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "programacion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "solicitud" (
    "id" SERIAL NOT NULL,
    "equipo_id" INTEGER NOT NULL,
    "reportada_por_id" INTEGER NOT NULL,
    "titulo" VARCHAR(150) NOT NULL,
    "descripcion" VARCHAR(2000) NOT NULL,
    "estado" "EstadoSolicitud" NOT NULL DEFAULT 'PENDIENTE',
    "motivo_rechazo" VARCHAR(500),
    "creada_en" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "solicitud_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "repuesto" (
    "id" SERIAL NOT NULL,
    "codigo" VARCHAR(30) NOT NULL,
    "nombre" VARCHAR(120) NOT NULL,
    "unidad" VARCHAR(20) NOT NULL DEFAULT 'unidad',
    "existencias" INTEGER NOT NULL DEFAULT 0,
    "stock_minimo" INTEGER NOT NULL DEFAULT 0,
    "costo_unitario" DECIMAL(12,2) NOT NULL,
    "activo" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "repuesto_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "movimiento_repuesto" (
    "id" SERIAL NOT NULL,
    "repuesto_id" INTEGER NOT NULL,
    "tipo" "TipoMovimiento" NOT NULL,
    "cantidad" INTEGER NOT NULL,
    "saldo" INTEGER NOT NULL,
    "costo_unitario" DECIMAL(12,2) NOT NULL,
    "motivo" VARCHAR(300) NOT NULL,
    "orden_id" INTEGER,
    "usuario_id" INTEGER NOT NULL,
    "creado_en" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "movimiento_repuesto_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "notificacion" (
    "id" SERIAL NOT NULL,
    "usuario_id" INTEGER NOT NULL,
    "clave" VARCHAR(120) NOT NULL,
    "tipo" VARCHAR(30) NOT NULL,
    "titulo" VARCHAR(150) NOT NULL,
    "mensaje" VARCHAR(500) NOT NULL,
    "orden_id" INTEGER,
    "leida_en" TIMESTAMP(3),
    "creada_en" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "notificacion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "auditoria" (
    "id" SERIAL NOT NULL,
    "usuario_id" INTEGER,
    "accion" VARCHAR(60) NOT NULL,
    "entidad" VARCHAR(40) NOT NULL,
    "entidad_id" VARCHAR(40),
    "detalle" JSONB,
    "ip" VARCHAR(60),
    "creada_en" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "auditoria_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "peticion_idempotente" (
    "clave" UUID NOT NULL,
    "usuario_id" INTEGER NOT NULL,
    "ruta" VARCHAR(200) NOT NULL,
    "estado_http" INTEGER,
    "respuesta" JSONB,
    "creada_en" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "peticion_idempotente_pkey" PRIMARY KEY ("clave","usuario_id")
);

-- CreateIndex
CREATE UNIQUE INDEX "usuario_correo_key" ON "usuario"("correo");

-- CreateIndex
CREATE UNIQUE INDEX "sesion_token_hash_key" ON "sesion"("token_hash");

-- CreateIndex
CREATE UNIQUE INDEX "sesion_token_anterior_key" ON "sesion"("token_anterior");

-- CreateIndex
CREATE INDEX "sesion_usuario_id_idx" ON "sesion"("usuario_id");

-- CreateIndex
CREATE UNIQUE INDEX "recuperacion_clave_token_hash_key" ON "recuperacion_clave"("token_hash");

-- CreateIndex
CREATE UNIQUE INDEX "sede_nombre_key" ON "sede"("nombre");

-- CreateIndex
CREATE UNIQUE INDEX "area_sede_id_nombre_key" ON "area"("sede_id", "nombre");

-- CreateIndex
CREATE UNIQUE INDEX "tipo_equipo_nombre_key" ON "tipo_equipo"("nombre");

-- CreateIndex
CREATE UNIQUE INDEX "equipo_codigo_key" ON "equipo"("codigo");

-- CreateIndex
CREATE UNIQUE INDEX "equipo_serial_key" ON "equipo"("serial");

-- CreateIndex
CREATE UNIQUE INDEX "equipo_qr_token_key" ON "equipo"("qr_token");

-- CreateIndex
CREATE INDEX "equipo_area_id_idx" ON "equipo"("area_id");

-- CreateIndex
CREATE INDEX "archivo_orden_id_idx" ON "archivo"("orden_id");

-- CreateIndex
CREATE INDEX "archivo_equipo_id_idx" ON "archivo"("equipo_id");

-- CreateIndex
CREATE UNIQUE INDEX "orden_solicitud_id_key" ON "orden"("solicitud_id");

-- CreateIndex
CREATE INDEX "orden_estado_idx" ON "orden"("estado");

-- CreateIndex
CREATE INDEX "orden_tecnico_id_estado_idx" ON "orden"("tecnico_id", "estado");

-- CreateIndex
CREATE INDEX "orden_equipo_id_idx" ON "orden"("equipo_id");

-- CreateIndex
CREATE INDEX "orden_creada_en_idx" ON "orden"("creada_en");

-- CreateIndex
CREATE UNIQUE INDEX "orden_programacion_id_fecha_programada_key" ON "orden"("programacion_id", "fecha_programada");

-- CreateIndex
CREATE INDEX "historial_orden_orden_id_idx" ON "historial_orden"("orden_id");

-- CreateIndex
CREATE INDEX "actividad_orden_orden_id_idx" ON "actividad_orden"("orden_id");

-- CreateIndex
CREATE UNIQUE INDEX "plantilla_checklist_nombre_key" ON "plantilla_checklist"("nombre");

-- CreateIndex
CREATE INDEX "item_checklist_plantilla_id_idx" ON "item_checklist"("plantilla_id");

-- CreateIndex
CREATE INDEX "programacion_activa_proxima_fecha_idx" ON "programacion"("activa", "proxima_fecha");

-- CreateIndex
CREATE INDEX "solicitud_estado_idx" ON "solicitud"("estado");

-- CreateIndex
CREATE INDEX "solicitud_reportada_por_id_idx" ON "solicitud"("reportada_por_id");

-- CreateIndex
CREATE UNIQUE INDEX "repuesto_codigo_key" ON "repuesto"("codigo");

-- CreateIndex
CREATE INDEX "movimiento_repuesto_repuesto_id_creado_en_idx" ON "movimiento_repuesto"("repuesto_id", "creado_en");

-- CreateIndex
CREATE INDEX "movimiento_repuesto_orden_id_idx" ON "movimiento_repuesto"("orden_id");

-- CreateIndex
CREATE INDEX "notificacion_usuario_id_creada_en_idx" ON "notificacion"("usuario_id", "creada_en");

-- CreateIndex
CREATE UNIQUE INDEX "notificacion_usuario_id_clave_key" ON "notificacion"("usuario_id", "clave");

-- CreateIndex
CREATE INDEX "auditoria_creada_en_idx" ON "auditoria"("creada_en");

-- CreateIndex
CREATE INDEX "auditoria_entidad_entidad_id_idx" ON "auditoria"("entidad", "entidad_id");

-- AddForeignKey
ALTER TABLE "usuario" ADD CONSTRAINT "usuario_area_id_fkey" FOREIGN KEY ("area_id") REFERENCES "area"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sesion" ADD CONSTRAINT "sesion_usuario_id_fkey" FOREIGN KEY ("usuario_id") REFERENCES "usuario"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "recuperacion_clave" ADD CONSTRAINT "recuperacion_clave_usuario_id_fkey" FOREIGN KEY ("usuario_id") REFERENCES "usuario"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "area" ADD CONSTRAINT "area_sede_id_fkey" FOREIGN KEY ("sede_id") REFERENCES "sede"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "equipo" ADD CONSTRAINT "equipo_tipo_id_fkey" FOREIGN KEY ("tipo_id") REFERENCES "tipo_equipo"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "equipo" ADD CONSTRAINT "equipo_responsable_id_fkey" FOREIGN KEY ("responsable_id") REFERENCES "usuario"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "equipo" ADD CONSTRAINT "equipo_area_id_fkey" FOREIGN KEY ("area_id") REFERENCES "area"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "archivo" ADD CONSTRAINT "archivo_equipo_id_fkey" FOREIGN KEY ("equipo_id") REFERENCES "equipo"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "archivo" ADD CONSTRAINT "archivo_orden_id_fkey" FOREIGN KEY ("orden_id") REFERENCES "orden"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "archivo" ADD CONSTRAINT "archivo_subido_por_id_fkey" FOREIGN KEY ("subido_por_id") REFERENCES "usuario"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "orden" ADD CONSTRAINT "orden_equipo_id_fkey" FOREIGN KEY ("equipo_id") REFERENCES "equipo"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "orden" ADD CONSTRAINT "orden_tecnico_id_fkey" FOREIGN KEY ("tecnico_id") REFERENCES "usuario"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "orden" ADD CONSTRAINT "orden_creada_por_id_fkey" FOREIGN KEY ("creada_por_id") REFERENCES "usuario"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "orden" ADD CONSTRAINT "orden_solicitud_id_fkey" FOREIGN KEY ("solicitud_id") REFERENCES "solicitud"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "orden" ADD CONSTRAINT "orden_programacion_id_fkey" FOREIGN KEY ("programacion_id") REFERENCES "programacion"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "orden" ADD CONSTRAINT "orden_plantilla_id_fkey" FOREIGN KEY ("plantilla_id") REFERENCES "plantilla_checklist"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "historial_orden" ADD CONSTRAINT "historial_orden_orden_id_fkey" FOREIGN KEY ("orden_id") REFERENCES "orden"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "historial_orden" ADD CONSTRAINT "historial_orden_usuario_id_fkey" FOREIGN KEY ("usuario_id") REFERENCES "usuario"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "actividad_orden" ADD CONSTRAINT "actividad_orden_orden_id_fkey" FOREIGN KEY ("orden_id") REFERENCES "orden"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "actividad_orden" ADD CONSTRAINT "actividad_orden_usuario_id_fkey" FOREIGN KEY ("usuario_id") REFERENCES "usuario"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "plantilla_checklist" ADD CONSTRAINT "plantilla_checklist_tipo_equipo_id_fkey" FOREIGN KEY ("tipo_equipo_id") REFERENCES "tipo_equipo"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "item_checklist" ADD CONSTRAINT "item_checklist_plantilla_id_fkey" FOREIGN KEY ("plantilla_id") REFERENCES "plantilla_checklist"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "respuesta_checklist" ADD CONSTRAINT "respuesta_checklist_orden_id_fkey" FOREIGN KEY ("orden_id") REFERENCES "orden"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "respuesta_checklist" ADD CONSTRAINT "respuesta_checklist_item_id_fkey" FOREIGN KEY ("item_id") REFERENCES "item_checklist"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "programacion" ADD CONSTRAINT "programacion_equipo_id_fkey" FOREIGN KEY ("equipo_id") REFERENCES "equipo"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "programacion" ADD CONSTRAINT "programacion_tecnico_id_fkey" FOREIGN KEY ("tecnico_id") REFERENCES "usuario"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "programacion" ADD CONSTRAINT "programacion_plantilla_id_fkey" FOREIGN KEY ("plantilla_id") REFERENCES "plantilla_checklist"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "solicitud" ADD CONSTRAINT "solicitud_equipo_id_fkey" FOREIGN KEY ("equipo_id") REFERENCES "equipo"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "solicitud" ADD CONSTRAINT "solicitud_reportada_por_id_fkey" FOREIGN KEY ("reportada_por_id") REFERENCES "usuario"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "movimiento_repuesto" ADD CONSTRAINT "movimiento_repuesto_repuesto_id_fkey" FOREIGN KEY ("repuesto_id") REFERENCES "repuesto"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "movimiento_repuesto" ADD CONSTRAINT "movimiento_repuesto_orden_id_fkey" FOREIGN KEY ("orden_id") REFERENCES "orden"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "movimiento_repuesto" ADD CONSTRAINT "movimiento_repuesto_usuario_id_fkey" FOREIGN KEY ("usuario_id") REFERENCES "usuario"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "notificacion" ADD CONSTRAINT "notificacion_usuario_id_fkey" FOREIGN KEY ("usuario_id") REFERENCES "usuario"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "auditoria" ADD CONSTRAINT "auditoria_usuario_id_fkey" FOREIGN KEY ("usuario_id") REFERENCES "usuario"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Migración 20261229000000_restricciones
-- Última barrera: aunque hubiera un error en el código, la base rechaza estos valores.
ALTER TABLE repuesto ADD CONSTRAINT repuesto_existencias_no_negativas CHECK (existencias >= 0 AND stock_minimo >= 0 AND costo_unitario >= 0);
ALTER TABLE movimiento_repuesto ADD CONSTRAINT movimiento_saldo_no_negativo CHECK (saldo >= 0);
ALTER TABLE orden ADD CONSTRAINT orden_costo_no_negativo CHECK (costo_mano_obra >= 0);
ALTER TABLE orden ADD CONSTRAINT orden_estado_con_tecnico CHECK (estado IN ('PENDIENTE', 'CANCELADA') OR tecnico_id IS NOT NULL);
ALTER TABLE programacion ADD CONSTRAINT programacion_frecuencia_positiva CHECK (frecuencia_valor > 0 AND anticipacion_dias >= 0);

-- Migración 20261231000000_rol_supervisor
-- Rol que gestiona órdenes, solicitudes, preventivos y repuestos, sin acceso a la configuración.
ALTER TYPE "Rol" ADD VALUE 'SUPERVISOR' BEFORE 'TECNICO';

COMMIT;
