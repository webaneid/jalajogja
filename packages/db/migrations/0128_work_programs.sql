-- Program Kerja per divisi per periode (docs/rencana-program-kerja.md). Semua schema tenant; aman diulang.
-- WAJIB sebelum kode baru.
-- Jalankan: docker compose exec -T postgres psql -U jalakarta -d jalakarta -v ON_ERROR_STOP=1 < packages/db/migrations/0128_work_programs.sql
DO $$
DECLARE s text;
BEGIN
  FOR s IN SELECT nspname FROM pg_namespace WHERE nspname LIKE 'tenant\_%' LOOP
    IF to_regclass(format('%I.officer_terms', s)) IS NULL THEN CONTINUE; END IF;
    EXECUTE format('CREATE TABLE IF NOT EXISTS %I.work_programs (
      id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      term_id        uuid NOT NULL REFERENCES %I.officer_terms(id) ON DELETE RESTRICT,
      division_id    uuid REFERENCES %I.divisions(id) ON DELETE RESTRICT,
      program        smallint NOT NULL CHECK (program BETWEEN 1 AND 5),
      year           integer,
      title          text NOT NULL,
      priority       text NOT NULL DEFAULT ''sedang'' CHECK (priority IN (''tinggi'',''sedang'',''rendah'')),
      background     text,
      objective      text NOT NULL,
      audience       text NOT NULL,
      target         text NOT NULL,
      steps          text,
      start_month    text NOT NULL CHECK (start_month ~ ''^\d{4}-(0[1-9]|1[0-2])$''),
      end_month      text NOT NULL CHECK (end_month ~ ''^\d{4}-(0[1-9]|1[0-2])$''),
      time_note      text,
      frequency      integer NOT NULL DEFAULT 1 CHECK (frequency BETWEEN 1 AND 500),
      location       text,
      pic_officer_id uuid REFERENCES %I.officers(id) ON DELETE SET NULL,
      pic_text       text,
      budget         jsonb NOT NULL DEFAULT ''{}''::jsonb,
      risks          text,
      notes          text,
      status         text NOT NULL DEFAULT ''draft'' CHECK (status IN (''draft'',''submitted'',''approved'')),
      created_by     uuid REFERENCES %I.users(id) ON DELETE SET NULL,
      created_at     timestamptz NOT NULL DEFAULT now(),
      updated_at     timestamptz NOT NULL DEFAULT now(),
      CHECK (end_month >= start_month)
    )', s, s, s, s, s);
    EXECUTE format('CREATE INDEX IF NOT EXISTS work_programs_term_idx ON %I.work_programs (term_id, division_id)', s);
  END LOOP;
END $$;
