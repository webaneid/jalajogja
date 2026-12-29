-- Staf non-anggota per periode (ADR-0010). Semua schema tenant; hanya menambah, aman diulang. WAJIB sebelum kode baru.
-- Jalankan sesudah 0123:
-- docker compose exec -T postgres psql -U jalakarta -d jalakarta -v ON_ERROR_STOP=1 < packages/db/migrations/0124_officer_staff.sql

DO $$
DECLARE
  s text;
BEGIN
  FOR s IN
    SELECT 'tenant_' || t.slug FROM public.tenants t
    WHERE to_regclass(format('%I.officer_terms', 'tenant_' || t.slug)) IS NOT NULL
  LOOP
    EXECUTE format($f$
      CREATE TABLE IF NOT EXISTS %1$I.officer_staff (
        id                UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
        term_id           UUID        NOT NULL REFERENCES %1$I.officer_terms(id) ON DELETE CASCADE,
        auth_user_id      TEXT        REFERENCES public."user"(id) ON DELETE SET NULL,
        name              TEXT        NOT NULL,
        email             TEXT        NOT NULL,
        phone             TEXT,
        position          TEXT        NOT NULL,
        is_active         BOOLEAN     NOT NULL DEFAULT TRUE,
        access_role       TEXT        NOT NULL CHECK (access_role IN ('ketua','sekretaris','bendahara','custom')),
        custom_role_id    UUID        REFERENCES %1$I.custom_roles(id) ON DELETE SET NULL,
        invite_token      TEXT        UNIQUE,
        invite_expires_at TIMESTAMPTZ,
        created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        UNIQUE (term_id, email)
      )$f$, s);
    RAISE NOTICE '%: staf siap', s;
  END LOOP;
END $$;
