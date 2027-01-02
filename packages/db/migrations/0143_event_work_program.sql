-- Event tertaut ke Program Kerja (docs/rencana-event-sinergi.md § 3). Semua schema tenant; aman diulang.
-- WAJIB sebelum kode baru.
-- Jalankan: docker compose exec -T postgres psql -U jalakarta -d jalakarta -v ON_ERROR_STOP=1 < packages/db/migrations/0143_event_work_program.sql
DO $$
DECLARE s text;
BEGIN
  FOR s IN SELECT nspname FROM pg_namespace WHERE nspname LIKE 'tenant\_%' LOOP
    IF to_regclass(format('%I.events', s)) IS NULL OR to_regclass(format('%I.work_programs', s)) IS NULL THEN CONTINUE; END IF;
    EXECUTE format('ALTER TABLE %I.events
      ADD COLUMN IF NOT EXISTS work_program_id uuid REFERENCES %I.work_programs(id) ON DELETE SET NULL', s, s);
  END LOOP;
END $$;
