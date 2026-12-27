-- Form kesediaan lampiran surat (docs/rencana-surat-mou-kesediaan.md). Semua schema tenant; aman diulang.
-- WAJIB sebelum kode baru.
-- Jalankan: docker compose exec -T postgres psql -U jalakarta -d jalakarta < packages/db/migrations/0119_surat_kesediaan.sql
DO $$
DECLARE s text;
BEGIN
  FOR s IN SELECT nspname FROM pg_namespace WHERE nspname LIKE 'tenant\_%' LOOP
    IF to_regclass(format('%I.letters', s)) IS NULL THEN CONTINUE; END IF;
    EXECUTE format('CREATE TABLE IF NOT EXISTS %I.letter_consent_forms (
      letter_id uuid PRIMARY KEY REFERENCES %I.letters(id) ON DELETE CASCADE,
      title text NOT NULL,
      statement text NOT NULL,
      closing text NOT NULL DEFAULT '''',
      updated_at timestamptz NOT NULL DEFAULT now()
    )', s, s);
    EXECUTE format('CREATE TABLE IF NOT EXISTS %I.letter_consents (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      letter_id uuid NOT NULL UNIQUE REFERENCES %I.letters(id) ON DELETE CASCADE,
      token text NOT NULL UNIQUE,
      token_expires_at timestamptz NOT NULL,
      code_hash text,
      code_expires_at timestamptz,
      code_attempts integer NOT NULL DEFAULT 0,
      code_sent integer NOT NULL DEFAULT 0,
      code_window_at timestamptz,
      code_total integer NOT NULL DEFAULT 0,
      code_last_at timestamptz,
      answer text CHECK (answer IN (''yes'',''no'')),
      data jsonb,
      statement jsonb,
      signature_png text,
      verification_hash text UNIQUE,
      answered_at timestamptz,
      created_at timestamptz NOT NULL DEFAULT now()
    )', s, s);
  END LOOP;
END $$;
