-- Mantenimiento autorizado, después del bootstrap (o para retirar su permiso).
-- Un rol propietario conserva DDL sobre sus esquemas; no necesita CREATE en BD
-- para editar objetos ya existentes. Reaplicar tras down puede necesitar otro bootstrap.
BEGIN;
DO $birdex$
BEGIN
  EXECUTE format('REVOKE CREATE ON DATABASE %I FROM birdex_migrator', current_database());
END;
$birdex$;
COMMIT;
-- Ejecutar después 004: verificar revocación efectiva, propiedad y privilegios.
