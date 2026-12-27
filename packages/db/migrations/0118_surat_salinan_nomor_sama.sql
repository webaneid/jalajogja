-- Surat per penerima boleh memakai nomor induk yang sama (docs/rencana-surat-acara.md): salinan dikeluarkan dari
-- aturan nomor unik. Semua schema tenant; aman diulang. WAJIB sebelum kode baru.
-- Jalankan: docker compose exec -T postgres psql -U jalakarta -d jalakarta < packages/db/migrations/0118_surat_salinan_nomor_sama.sql
DO $$
DECLARE s text;
BEGIN
  FOR s IN SELECT nspname FROM pg_namespace WHERE nspname LIKE 'tenant\_%' LOOP
    IF to_regclass(format('%I.letters', s)) IS NULL THEN CONTINUE; END IF;
    EXECUTE format('CREATE UNIQUE INDEX IF NOT EXISTS letters_number_unique_v2 ON %I.letters (letter_number) WHERE type <> ''incoming'' AND bulk_parent_id IS NULL', s);
    EXECUTE format('DROP INDEX IF EXISTS %I.letters_own_number_unique', s);
  END LOOP;
END $$;
