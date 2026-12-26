-- Modul Surat (docs/audit-surat-2026-12.md): nomor unik hanya surat keluar/nota, tanggal terima + nomor agenda,
-- disposisi, riwayat perubahan. Semua schema tenant; aman diulang. WAJIB sebelum kode baru.
-- Jalankan: docker compose exec -T postgres psql -U jalakarta -d jalakarta < packages/db/migrations/0117_surat_disposisi.sql
DO $$
DECLARE s text;
BEGIN
  FOR s IN SELECT nspname FROM pg_namespace WHERE nspname LIKE 'tenant\_%' LOOP
    IF to_regclass(format('%I.letters', s)) IS NULL THEN CONTINUE; END IF;

    EXECUTE format('ALTER TABLE %I.letters DROP CONSTRAINT IF EXISTS letters_letter_number_key', s);
    EXECUTE format('CREATE UNIQUE INDEX IF NOT EXISTS letters_own_number_unique ON %I.letters (letter_number) WHERE type <> ''incoming''', s);
    EXECUTE format('ALTER TABLE %I.letters
      ADD COLUMN IF NOT EXISTS received_date date,
      ADD COLUMN IF NOT EXISTS agenda_number text', s);

    EXECUTE format('CREATE TABLE IF NOT EXISTS %I.letter_dispositions (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      letter_id uuid NOT NULL REFERENCES %I.letters(id) ON DELETE CASCADE,
      member_id uuid NOT NULL REFERENCES public.members(id) ON DELETE CASCADE,
      kind text NOT NULL CHECK (kind IN (''tindak_lanjut'',''pemberitahuan'')),
      instruction text,
      due_date date,
      channel text NOT NULL DEFAULT ''none'' CHECK (channel IN (''none'',''whatsapp'',''email'')),
      token text NOT NULL UNIQUE,
      token_expires_at timestamptz NOT NULL,
      failed_attempts integer NOT NULL DEFAULT 0,
      notified_at timestamptz,
      done_at timestamptz,
      done_note text,
      created_by uuid NOT NULL,
      created_at timestamptz NOT NULL DEFAULT now(),
      UNIQUE (letter_id, member_id)
    )', s, s);

    -- Tanpa FK ke letters: riwayat tetap ada setelah surat dihapus
    EXECUTE format('CREATE TABLE IF NOT EXISTS %I.letter_events (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      letter_id uuid NOT NULL,
      actor_name text NOT NULL,
      action text NOT NULL,
      detail text,
      created_at timestamptz NOT NULL DEFAULT now()
    )', s);
    EXECUTE format('CREATE INDEX IF NOT EXISTS idx_letter_events_letter ON %I.letter_events (letter_id, created_at)', s);
  END LOOP;
END $$;
