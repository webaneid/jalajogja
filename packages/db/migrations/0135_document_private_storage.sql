-- File Dokumen pindah ke bucket privat (docs/arsitektur-document.md). Semua schema tenant; aman diulang.
-- WAJIB sebelum kode baru. Sesudah deploy jalankan apps/web/scripts/move-documents-private.ts.
-- Jalankan: docker compose exec -T postgres psql -U jalakarta -d jalakarta -v ON_ERROR_STOP=1 < packages/db/migrations/0135_document_private_storage.sql
DO $$
DECLARE s text;
BEGIN
  FOR s IN SELECT nspname FROM pg_namespace WHERE nspname LIKE 'tenant\_%' LOOP
    IF to_regclass(format('%I.document_versions', s)) IS NULL THEN CONTINUE; END IF;
    EXECUTE format('ALTER TABLE %I.document_versions ADD COLUMN IF NOT EXISTS private_key text', s);
  END LOOP;
END $$;
