-- Última barrera: aunque hubiera un error en el código, la base rechaza estos valores.
ALTER TABLE repuesto ADD CONSTRAINT repuesto_existencias_no_negativas CHECK (existencias >= 0 AND stock_minimo >= 0 AND costo_unitario >= 0);
ALTER TABLE movimiento_repuesto ADD CONSTRAINT movimiento_saldo_no_negativo CHECK (saldo >= 0);
ALTER TABLE orden ADD CONSTRAINT orden_costo_no_negativo CHECK (costo_mano_obra >= 0);
ALTER TABLE orden ADD CONSTRAINT orden_estado_con_tecnico CHECK (estado IN ('PENDIENTE', 'CANCELADA') OR tecnico_id IS NOT NULL);
ALTER TABLE programacion ADD CONSTRAINT programacion_frecuencia_positiva CHECK (frecuencia_valor > 0 AND anticipacion_dias >= 0);
