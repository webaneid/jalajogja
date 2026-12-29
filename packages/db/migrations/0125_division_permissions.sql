-- Hak akses per divisi (docs/rencana-pengurus-periode.md § 9, ADR-0011). Semua schema tenant; aman diulang.
-- WAJIB sebelum kode baru (sesudah 0123 dan 0124).
-- Jalankan: docker compose exec -T postgres psql -U jalakarta -d jalakarta -v ON_ERROR_STOP=1 < packages/db/migrations/0125_division_permissions.sql

DO $$
DECLARE
  s text;
  c record;
BEGIN
  FOR s IN
    SELECT 'tenant_' || t.slug FROM public.tenants t
    WHERE to_regclass(format('%I.officer_terms', 'tenant_' || t.slug)) IS NOT NULL
  LOOP
    EXECUTE format('ALTER TABLE %I.divisions ADD COLUMN IF NOT EXISTS permissions JSONB', s);
    -- Peran baru "divisi" (hak akses dari divisi, tanpa custom_role_id).
    -- Buang SEMUA batasan yang menyebut role, apa pun namanya (tenant lama punya mis. users_role_new_check).
    FOR c IN
      SELECT con.conrelid::regclass AS tbl, con.conname FROM pg_constraint con
      WHERE con.contype = 'c' AND pg_get_constraintdef(con.oid) ~ 'role'
        AND con.conrelid IN (to_regclass(format('%I.users', s)), to_regclass(format('%I.tenant_invites', s)), to_regclass(format('%I.officers', s)))
    LOOP
      EXECUTE format('ALTER TABLE %s DROP CONSTRAINT %I', c.tbl, c.conname);
    END LOOP;
    EXECUTE format($f$ALTER TABLE %I.users
      ADD CONSTRAINT users_role_check CHECK (role IN ('owner','ketua','sekretaris','bendahara','custom','divisi')),
      ADD CONSTRAINT users_custom_role_check CHECK (
        (role IN ('owner','ketua','sekretaris','bendahara','divisi') AND custom_role_id IS NULL)
        OR (role = 'custom' AND custom_role_id IS NOT NULL))$f$, s);
    EXECUTE format($f$ALTER TABLE %I.tenant_invites
      ADD CONSTRAINT tenant_invites_role_check CHECK (role IN ('ketua','sekretaris','bendahara','custom','divisi')),
      ADD CONSTRAINT invites_custom_role_check CHECK (
        (role IN ('ketua','sekretaris','bendahara','divisi') AND custom_role_id IS NULL)
        OR (role = 'custom' AND custom_role_id IS NOT NULL))$f$, s);
    EXECUTE format($f$ALTER TABLE %I.officers ADD CONSTRAINT officers_access_role_check
      CHECK (access_role IN ('ketua','sekretaris','bendahara','custom','divisi'))$f$, s);
    RAISE NOTICE '%: hak akses divisi siap', s;
  END LOOP;
END $$;
