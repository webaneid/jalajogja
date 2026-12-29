-- Pelaksanaan program kerja disimpan di tabel kegiatan Laporan Tahunan (docs/rencana-program-kerja.md § 7).
-- Semua schema tenant; aman diulang. WAJIB sebelum kode baru, sesudah 0128 dan 0129.
-- Jalankan: docker compose exec -T postgres psql -U jalakarta -d jalakarta -v ON_ERROR_STOP=1 < packages/db/migrations/0130_work_program_realization.sql
DO $$
DECLARE s text;
BEGIN
  FOR s IN SELECT nspname FROM pg_namespace WHERE nspname LIKE 'tenant\_%' LOOP
    IF to_regclass(format('%I.activities', s)) IS NULL OR to_regclass(format('%I.work_programs', s)) IS NULL THEN CONTINUE; END IF;
    EXECUTE format('ALTER TABLE %I.activities
      ADD COLUMN IF NOT EXISTS work_program_id uuid REFERENCES %I.work_programs(id) ON DELETE RESTRICT,
      ADD COLUMN IF NOT EXISTS outcome        text CHECK (outcome IN (''tercapai'',''sebagian'',''tidak'')),
      ADD COLUMN IF NOT EXISTS obstacles      text,
      ADD COLUMN IF NOT EXISTS budget_actual  jsonb NOT NULL DEFAULT ''{}''::jsonb,
      ADD COLUMN IF NOT EXISTS post_ids       jsonb NOT NULL DEFAULT ''[]''::jsonb,
      ADD COLUMN IF NOT EXISTS attachments    jsonb NOT NULL DEFAULT ''[]''::jsonb,
      ADD COLUMN IF NOT EXISTS verified_at    timestamptz,
      ADD COLUMN IF NOT EXISTS verified_name  text', s, s);
    EXECUTE format('CREATE INDEX IF NOT EXISTS activities_work_program_idx ON %I.activities (work_program_id)', s);
  END LOOP;
END $$;
