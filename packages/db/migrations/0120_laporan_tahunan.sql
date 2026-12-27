-- Laporan Tahunan: laporan per tahun, kegiatan, rapat (docs/rencana-laporan-tahunan.md). Semua schema tenant; aman diulang.
-- WAJIB sebelum kode baru.
-- Jalankan: docker compose exec -T postgres psql -U jalakarta -d jalakarta < packages/db/migrations/0120_laporan_tahunan.sql
DO $$
DECLARE s text;
BEGIN
  FOR s IN SELECT nspname FROM pg_namespace WHERE nspname LIKE 'tenant\_%' LOOP
    IF to_regclass(format('%I.users', s)) IS NULL THEN CONTINUE; END IF;
    EXECUTE format('CREATE TABLE IF NOT EXISTS %I.activities (
        id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        kind         text NOT NULL DEFAULT ''kegiatan'' CHECK (kind IN (''kegiatan'',''rapat'')),
        program      smallint CHECK (program BETWEEN 1 AND 5),
        title        text NOT NULL,
        start_date   date NOT NULL,
        end_date     date,
        location     text,
        audience     text,
        participants integer,
        result       text,
        story        text,
        detail       jsonb NOT NULL DEFAULT ''{}''::jsonb,
        photo_ids    jsonb NOT NULL DEFAULT ''[]''::jsonb,
        doc_url      text,
        created_by   uuid REFERENCES %I.users(id) ON DELETE SET NULL,
        created_at   timestamptz NOT NULL DEFAULT now(),
        updated_at   timestamptz NOT NULL DEFAULT now(),
        CHECK (kind = ''rapat'' OR program IS NOT NULL)
    )', s, s);
    EXECUTE format('CREATE INDEX IF NOT EXISTS activities_date_idx ON %I.activities (start_date)', s);
    EXECUTE format('CREATE TABLE IF NOT EXISTS %I.annual_reports (
      id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      year         integer NOT NULL UNIQUE,
      period_start date NOT NULL,
      period_end   date NOT NULL,
      content      jsonb NOT NULL DEFAULT ''{}''::jsonb,
      created_by   uuid REFERENCES %I.users(id) ON DELETE SET NULL,
      created_at   timestamptz NOT NULL DEFAULT now(),
      updated_at   timestamptz NOT NULL DEFAULT now(),
      CHECK (period_end >= period_start)
    )', s, s);
  END LOOP;
END $$;
