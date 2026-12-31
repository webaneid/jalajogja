-- Notulensi rapat (docs/rencana-notulensi.md § 5). Semua schema tenant; aman diulang.
-- WAJIB sebelum kode baru, sesudah 0132.
-- Jalankan: docker compose exec -T postgres psql -U jalakarta -d jalakarta -v ON_ERROR_STOP=1 < packages/db/migrations/0133_meeting_minutes.sql
DO $$
DECLARE s text;
BEGIN
  FOR s IN SELECT nspname FROM pg_namespace WHERE nspname LIKE 'tenant\_%' LOOP
    IF to_regclass(format('%I.activities', s)) IS NULL OR to_regclass(format('%I.officers', s)) IS NULL THEN CONTINUE; END IF;
    EXECUTE format('CREATE TABLE IF NOT EXISTS %I.meeting_minutes (
      id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      title             text NOT NULL,
      meeting_type      text NOT NULL,
      meeting_date      date NOT NULL,
      start_time        text,
      end_time          text,
      location          text,
      audience          text,
      leader_officer_id uuid REFERENCES %I.officers(id) ON DELETE SET NULL,
      leader_name       text NOT NULL,
      leader_position   text NOT NULL,
      notulis_user_id   uuid REFERENCES %I.users(id) ON DELETE SET NULL,
      notulis_name      text NOT NULL,
      attendees         jsonb NOT NULL DEFAULT ''[]''::jsonb,
      agendas           jsonb NOT NULL DEFAULT ''[]''::jsonb,
      next_meeting      text,
      story             text,
      photo_ids         jsonb NOT NULL DEFAULT ''[]''::jsonb,
      doc_url           text,
      created_at        timestamptz NOT NULL DEFAULT now(),
      updated_at        timestamptz NOT NULL DEFAULT now()
    )', s, s, s);
    EXECUTE format('ALTER TABLE %I.meeting_minutes ADD COLUMN IF NOT EXISTS share_token uuid UNIQUE', s);
    EXECUTE format('CREATE INDEX IF NOT EXISTS meeting_minutes_date_idx ON %I.meeting_minutes (meeting_date)', s);
    EXECUTE format('ALTER TABLE %I.activities ADD COLUMN IF NOT EXISTS minutes_id uuid REFERENCES %I.meeting_minutes(id) ON DELETE CASCADE', s, s);
    EXECUTE format('CREATE UNIQUE INDEX IF NOT EXISTS activities_minutes_idx ON %I.activities (minutes_id)', s);
    EXECUTE format('CREATE TABLE IF NOT EXISTS %I.minutes_signatures (
      id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      minutes_id        uuid NOT NULL REFERENCES %I.meeting_minutes(id) ON DELETE CASCADE,
      role              text NOT NULL CHECK (role IN (''leader'',''notulis'')),
      token             uuid NOT NULL UNIQUE,
      token_expires_at  timestamptz NOT NULL,
      signed_at         timestamptz,
      verification_hash text UNIQUE,
      UNIQUE (minutes_id, role)
    )', s, s);
  END LOOP;
END $$;
