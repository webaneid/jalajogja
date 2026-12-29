-- Pengurus lama yang dicatat nama saja, untuk dokumentasi (docs/rencana-pengurus-periode.md § 13).
-- Semua schema tenant; aman diulang. WAJIB sebelum kode baru, sesudah 0131.
-- Jalankan: docker compose exec -T postgres psql -U jalakarta -d jalakarta -v ON_ERROR_STOP=1 < packages/db/migrations/0132_officer_history.sql
DO $$
DECLARE s text;
BEGIN
  FOR s IN SELECT nspname FROM pg_namespace WHERE nspname LIKE 'tenant\_%' LOOP
    IF to_regclass(format('%I.officer_terms', s)) IS NULL THEN CONTINUE; END IF;
    EXECUTE format('CREATE TABLE IF NOT EXISTS %I.officer_history (
      id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      term_id    uuid NOT NULL REFERENCES %I.officer_terms(id) ON DELETE CASCADE,
      name       text NOT NULL,
      position   text NOT NULL,
      photo_url  text,
      sort_order integer NOT NULL DEFAULT 0,
      created_at timestamptz NOT NULL DEFAULT now(),
      updated_at timestamptz NOT NULL DEFAULT now()
    )', s, s);
    EXECUTE format('CREATE INDEX IF NOT EXISTS officer_history_term_idx ON %I.officer_history (term_id)', s);
  END LOOP;
END $$;
