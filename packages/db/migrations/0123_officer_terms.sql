-- Periode kepengurusan (docs/rencana-pengurus-periode.md, ADR-0009). Semua schema tenant; hanya menambah, aman diulang.
-- WAJIB sebelum kode baru.
-- Jalankan: docker compose exec -T postgres psql -U jalakarta -d jalakarta -v ON_ERROR_STOP=1 < packages/db/migrations/0123_officer_terms.sql

DO $$
DECLARE
  s   text;
  tid uuid;
BEGIN
  FOR s IN
    SELECT 'tenant_' || t.slug FROM public.tenants t
    WHERE to_regclass(format('%I.officers', 'tenant_' || t.slug)) IS NOT NULL
  LOOP
    EXECUTE format($f$
      CREATE TABLE IF NOT EXISTS %I.officer_terms (
        id         UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
        name       TEXT        NOT NULL,
        start_date DATE        NOT NULL,
        end_date   DATE,
        status     TEXT        NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','active','closed')),
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )$f$, s);
    EXECUTE format($f$CREATE UNIQUE INDEX IF NOT EXISTS officer_terms_one_active ON %I.officer_terms (status) WHERE status = 'active'$f$, s);
    EXECUTE format('ALTER TABLE %I.divisions ADD COLUMN IF NOT EXISTS term_id UUID REFERENCES %I.officer_terms(id) ON DELETE RESTRICT', s, s);
    EXECUTE format('ALTER TABLE %I.officers ADD COLUMN IF NOT EXISTS term_id UUID REFERENCES %I.officer_terms(id) ON DELETE RESTRICT', s, s);
    EXECUTE format($f$ALTER TABLE %I.officers ADD COLUMN IF NOT EXISTS access_role TEXT CHECK (access_role IN ('ketua','sekretaris','bendahara','custom'))$f$, s);
    EXECUTE format('ALTER TABLE %I.officers ADD COLUMN IF NOT EXISTS custom_role_id UUID REFERENCES %I.custom_roles(id) ON DELETE SET NULL', s, s);
    EXECUTE format('CREATE INDEX IF NOT EXISTS idx_officers_term_id ON %I.officers (term_id)', s);

    -- Data yang sudah ada → "Periode pertama" (aktif). Tanggal selesai hanya diisi bila semua pengurus punya tanggal akhir.
    EXECUTE format('SELECT id FROM %I.officer_terms LIMIT 1', s) INTO tid;
    IF tid IS NULL THEN
      EXECUTE format($f$
        INSERT INTO %1$I.officer_terms (name, start_date, end_date, status)
        SELECT 'Periode pertama',
               COALESCE((SELECT MIN(period_start) FROM %1$I.officers), CURRENT_DATE),
               (SELECT CASE WHEN COUNT(*) > 0 AND COUNT(*) = COUNT(period_end) THEN MAX(period_end) END FROM %1$I.officers),
               'active'
        WHERE EXISTS (SELECT 1 FROM %1$I.officers) OR EXISTS (SELECT 1 FROM %1$I.divisions)
        RETURNING id$f$, s) INTO tid;
      IF tid IS NOT NULL THEN
        EXECUTE format('UPDATE %I.divisions SET term_id = $1 WHERE term_id IS NULL', s) USING tid;
        EXECUTE format('UPDATE %I.officers SET term_id = $1 WHERE term_id IS NULL', s) USING tid;
        EXECUTE format($f$
          UPDATE %1$I.officers o SET access_role = u.role, custom_role_id = u.custom_role_id
          FROM %1$I.users u WHERE u.member_id = o.member_id AND u.role <> 'owner' AND o.access_role IS NULL$f$, s);
      END IF;
    END IF;
    RAISE NOTICE '%: periode siap', s;
  END LOOP;
END $$;
