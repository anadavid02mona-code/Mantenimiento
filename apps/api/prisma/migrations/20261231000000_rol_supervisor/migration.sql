-- Rol que gestiona órdenes, solicitudes, preventivos y repuestos, sin acceso a la configuración.
ALTER TYPE "Rol" ADD VALUE 'SUPERVISOR' BEFORE 'TECNICO';
