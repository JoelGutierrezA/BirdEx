-- Plantilla de mantenimiento privilegiado; no se ejecuta automaticamente.
-- No API publica ni autoasignacion. Mantener fuera del frontend.
-- Sustituir el UUID solo por una identidad REAL, confirmada y activa.
-- Ejecutar con una identidad previamente autorizada a esta operacion (RLS incluida).
-- No otorga permisos, no cambia propietarios, no desactiva RLS.
BEGIN;
DO $birdex$
DECLARE target uuid := '00000000-0000-0000-0000-000000000000'; affected integer;
BEGIN
  IF target='00000000-0000-0000-0000-000000000000'::uuid THEN
    RAISE EXCEPTION 'Configure a reviewed real identity; no default administrator';
  END IF;
  UPDATE app.users u SET role_code='administrador'
    WHERE u.id=target AND u.status='active' AND EXISTS(
      SELECT 1 FROM auth.users a WHERE a.id=u.id AND a.email_confirmed_at IS NOT NULL);
  GET DIAGNOSTICS affected=ROW_COUNT;
  IF affected<>1 THEN RAISE EXCEPTION 'Active verified identity or authorized maintenance permission missing'; END IF;
END;
$birdex$;
COMMIT;
