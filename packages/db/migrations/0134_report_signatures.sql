-- Tanda tangan digital Laporan Tahunan (docs/rencana-laporan-tahunan.md). Semua schema tenant; aman diulang.
-- WAJIB sebelum kode baru, sesudah 0133.
-- Jalankan: docker compose exec -T postgres psql -U jalakarta -d jalakarta -v ON_ERROR_STOP=1 < packages/db/migrations/0134_report_signatures.sql
DO $$
DECLARE s text;
BEGIN
  FOR s IN SELECT nspname FROM pg_namespace WHERE nspname LIKE 'tenant\_%' LOOP
    IF to_regclass(format('%I.annual_reports', s)) IS NULL THEN CONTINUE; END IF;
    EXECUTE format('CREATE TABLE IF NOT EXISTS %I.report_finals (
      report_id     uuid PRIMARY KEY REFERENCES %I.annual_reports(id) ON DELETE CASCADE,
      html          text NOT NULL,
      paper         text NOT NULL,
      filename      text NOT NULL,
      finalized_by  uuid REFERENCES %I.users(id) ON DELETE SET NULL,
      finalized_at  timestamptz NOT NULL DEFAULT now()
    )', s, s, s);
    EXECUTE format('CREATE TABLE IF NOT EXISTS %I.report_signatures (
      id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      report_id         uuid NOT NULL REFERENCES %I.report_finals(report_id) ON DELETE CASCADE,
      role              text NOT NULL CHECK (role IN (''ketua'',''sekretaris'')),
      member_id         uuid NOT NULL,
      name              text NOT NULL,
      position          text NOT NULL,
      token             uuid NOT NULL UNIQUE,
      token_expires_at  timestamptz NOT NULL,
      signed_at         timestamptz,
      verification_hash text UNIQUE,
      drawing           text,
      UNIQUE (report_id, role)
    )', s, s);
  END LOOP;
END $$;
