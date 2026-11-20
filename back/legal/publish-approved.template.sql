-- NO EJECUTAR antes de completar campos y obtener aprobacion del propietario.
-- Editar primero los borradores mediante la credencial migrator y revisarlos.
-- No habilita registros del proveedor Supabase.
BEGIN;
SET LOCAL birdex.owner_legal_approval = 'PENDIENTE_APROBACION';
DO $birdex$
DECLARE affected integer;
BEGIN
  IF current_user<>'birdex_migrator' OR current_setting('birdex.owner_legal_approval',true)<>'CONFIRMADA' THEN
    RAISE EXCEPTION 'Se requiere aprobacion explicita del propietario';
  END IF;
  IF NOT pg_try_advisory_xact_lock(1360001,1) THEN RAISE EXCEPTION 'Otro release en curso'; END IF;
  IF EXISTS(SELECT 1 FROM app.legal_documents WHERE status='published' AND locale='es-CL') THEN
    RAISE EXCEPTION 'Revisar sustitucion de versiones publicadas antes de continuar';
  END IF;
  IF EXISTS(SELECT 1 FROM app.legal_documents WHERE version='1.0.0-review' AND locale='es-CL'
    AND (strpos(content::text,'{{')>0 OR content::text LIKE '%PENDIENTE_APROBACION%')) THEN
    RAISE EXCEPTION 'Aun existen datos o decisiones pendientes';
  END IF;
  UPDATE app.legal_documents SET version='1.0.0',status='published',effective_at=now()
    WHERE version='1.0.0-review' AND locale='es-CL' AND status='draft' AND kind IN ('terms','privacy');
  GET DIAGNOSTICS affected=ROW_COUNT;
  IF affected<>2 THEN RAISE EXCEPTION 'Se requieren ambos documentos revisados'; END IF;
END;
$birdex$;
COMMIT;
