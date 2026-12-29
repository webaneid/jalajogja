-- Cabut akses tanpa menghapus baris pengguna (ADR-0012). Semua schema tenant; aman diulang.
-- WAJIB sebelum kode baru (sesudah 0125).
-- Jalankan: docker compose exec -T postgres psql -U jalakarta -d jalakarta -v ON_ERROR_STOP=1 < packages/db/migrations/0127_user_revoked_role.sql

DO $$
DECLARE s text;
BEGIN
  FOR s IN
    SELECT 'tenant_' || t.slug FROM public.tenants t
    WHERE to_regclass(format('%I.users', 'tenant_' || t.slug)) IS NOT NULL
  LOOP
    EXECUTE format('ALTER TABLE %I.users DROP CONSTRAINT IF EXISTS users_role_check, DROP CONSTRAINT IF EXISTS users_custom_role_check', s);
    EXECUTE format($f$ALTER TABLE %I.users
      ADD CONSTRAINT users_role_check CHECK (role IN ('owner','ketua','sekretaris','bendahara','custom','divisi','nonaktif')),
      ADD CONSTRAINT users_custom_role_check CHECK (
        (role IN ('owner','ketua','sekretaris','bendahara','divisi','nonaktif') AND custom_role_id IS NULL)
        OR (role = 'custom' AND custom_role_id IS NOT NULL))$f$, s);
    RAISE NOTICE '%: peran nonaktif siap', s;
  END LOOP;
END $$;
