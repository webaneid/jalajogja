-- Evaluasi program kerja: tunda/batalkan dan catatan rapat (docs/rencana-program-kerja.md § 8).
-- Semua schema tenant; aman diulang. WAJIB sebelum kode baru, sesudah 0128–0130.
-- Jalankan: docker compose exec -T postgres psql -U jalakarta -d jalakarta -v ON_ERROR_STOP=1 < packages/db/migrations/0131_work_program_evaluation.sql
DO $$
DECLARE s text;
BEGIN
  FOR s IN SELECT nspname FROM pg_namespace WHERE nspname LIKE 'tenant\_%' LOOP
    IF to_regclass(format('%I.work_program_logs', s)) IS NULL THEN CONTINUE; END IF;
    EXECUTE format('ALTER TABLE %I.work_programs ADD COLUMN IF NOT EXISTS state_override text CHECK (state_override IN (''ditunda'',''dibatalkan''))', s);
    EXECUTE format('ALTER TABLE %I.work_program_logs DROP CONSTRAINT IF EXISTS work_program_logs_action_check', s);
    EXECUTE format('ALTER TABLE %I.work_program_logs ADD CONSTRAINT work_program_logs_action_check
      CHECK (action IN (''submit'',''approve'',''return'',''reopen'',''postpone'',''cancel'',''resume''))', s);
    EXECUTE format('CREATE TABLE IF NOT EXISTS %I.work_program_evaluations (
      id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      program_id   uuid NOT NULL REFERENCES %I.work_programs(id) ON DELETE CASCADE,
      meeting_date date NOT NULL,
      note         text NOT NULL,
      follow_up    text,
      actor_id     uuid REFERENCES %I.users(id) ON DELETE SET NULL,
      actor_name   text NOT NULL,
      created_at   timestamptz NOT NULL DEFAULT now()
    )', s, s, s);
    EXECUTE format('CREATE INDEX IF NOT EXISTS work_program_evaluations_program_idx ON %I.work_program_evaluations (program_id, meeting_date)', s);
  END LOOP;
END $$;
