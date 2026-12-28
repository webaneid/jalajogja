-- Dokumentasi surat: penanda Data Lama + tautan ke Kontak (docs/rencana-surat-dokumentasi.md). Semua schema tenant;
-- aman diulang. WAJIB sebelum kode baru.
-- Jalankan: docker compose exec -T postgres psql -U jalakarta -d jalakarta < packages/db/migrations/0121_surat_dokumentasi.sql
DO $$
DECLARE s text;
BEGIN
  FOR s IN SELECT nspname FROM pg_namespace WHERE nspname LIKE 'tenant\_%' LOOP
    IF to_regclass(format('%I.letters', s)) IS NULL THEN CONTINUE; END IF;
    EXECUTE format('ALTER TABLE %I.letters ADD COLUMN IF NOT EXISTS is_archive boolean NOT NULL DEFAULT false', s);
    EXECUTE format('ALTER TABLE %I.letters ADD COLUMN IF NOT EXISTS contact_id uuid REFERENCES %I.letter_contacts(id) ON DELETE SET NULL', s, s);
  END LOOP;
END $$;
