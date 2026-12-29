-- Staf yang dipilih dari anggota (docs/rencana-pengurus-periode.md § 10). Aman diulang. WAJIB sebelum kode (sesudah 0124).
-- Jalankan: docker compose exec -T postgres psql -U jalakarta -d jalakarta -v ON_ERROR_STOP=1 < packages/db/migrations/0126_staff_member.sql

DO $$
DECLARE s text;
BEGIN
  FOR s IN
    SELECT 'tenant_' || t.slug FROM public.tenants t
    WHERE to_regclass(format('%I.officer_staff', 'tenant_' || t.slug)) IS NOT NULL
  LOOP
    EXECUTE format('ALTER TABLE %I.officer_staff ADD COLUMN IF NOT EXISTS member_id UUID REFERENCES public.members(id) ON DELETE SET NULL', s);
    RAISE NOTICE '%: kolom staf anggota siap', s;
  END LOOP;
END $$;
