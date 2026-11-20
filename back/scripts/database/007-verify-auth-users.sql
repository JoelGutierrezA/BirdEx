SELECT conname, pg_get_constraintdef(oid) AS definition, convalidated
FROM pg_constraint
WHERE conrelid = 'app.users'::regclass
  AND conname = 'users_supabase_auth_fk';
-- Esperado: FOREIGN KEY (id) REFERENCES auth.users(id) ON DELETE RESTRICT,
-- convalidated = true.
