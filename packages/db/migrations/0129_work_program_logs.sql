-- Riwayat pengesahan Program Kerja (docs/rencana-program-kerja.md § 6). Semua schema tenant; aman diulang.
-- WAJIB sebelum kode baru, sesudah 0128.
-- Jalankan: docker compose exec -T postgres psql -U jalakarta -d jalakarta -v ON_ERROR_STOP=1 < packages/db/migrations/0129_work_program_logs.sql
DO $$
DECLARE s text;
BEGIN
  FOR s IN SELECT nspname FROM pg_namespace WHERE nspname LIKE 'tenant\_%' LOOP
    IF to_regclass(format('%I.work_programs', s)) IS NULL THEN CONTINUE; END IF;
    EXECUTE format('CREATE TABLE IF NOT EXISTS %I.work_program_logs (
      id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      program_id uuid NOT NULL REFERENCES %I.work_programs(id) ON DELETE CASCADE,
      action     text NOT NULL CHECK (action IN (''submit'',''approve'',''return'',''reopen'')),
      note       text,
      actor_id   uuid REFERENCES %I.users(id) ON DELETE SET NULL,
      actor_name text NOT NULL,
      created_at timestamptz NOT NULL DEFAULT now()
    )', s, s, s);
    EXECUTE format('CREATE INDEX IF NOT EXISTS work_program_logs_program_idx ON %I.work_program_logs (program_id, created_at)', s);
  END LOOP;
END $$;
