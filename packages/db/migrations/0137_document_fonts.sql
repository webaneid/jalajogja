-- Font dokumen bertanda tangan dibekukan (docs/rencana-font-brand.md § 4). Dokumen yang SUDAH ditandatangani
-- diisi font lamanya (pengaturan Surat, bawaan Times New Roman). Semua schema tenant; aman diulang.
-- WAJIB tepat sebelum kode baru, sesudah 0136. JANGAN diulang sesudah pengaturan font disimpan dengan kode baru.
-- Jalankan: docker compose exec -T postgres psql -U jalakarta -d jalakarta -v ON_ERROR_STOP=1 < packages/db/migrations/0137_document_fonts.sql
DO $$
DECLARE s text; old text; fonts jsonb;
BEGIN
  FOR s IN SELECT nspname FROM pg_namespace WHERE nspname LIKE 'tenant\_%' LOOP
    IF to_regclass(format('%I.settings', s)) IS NULL THEN CONTINUE; END IF;
    EXECUTE format($q$SELECT value->>'body_font' FROM %I.settings WHERE key = 'letter_config' AND "group" = 'general'$q$, s) INTO old;
    old := COALESCE(NULLIF(old, ''), 'Times New Roman');
    fonts := jsonb_build_object('heading', old, 'body', old);

    IF to_regclass(format('%I.letters', s)) IS NOT NULL THEN
      EXECUTE format('ALTER TABLE %I.letters ADD COLUMN IF NOT EXISTS doc_fonts jsonb', s);
      -- salinan surat massal memakai tanda tangan surat induk
      IF to_regclass(format('%I.letter_signatures', s)) IS NOT NULL THEN
        EXECUTE format('UPDATE %1$I.letters l SET doc_fonts = $1 WHERE l.doc_fonts IS NULL AND EXISTS (
          SELECT 1 FROM %1$I.letter_signatures g WHERE g.letter_id IN (l.id, l.bulk_parent_id) AND g.signed_at IS NOT NULL)', s) USING fonts;
      END IF;
      IF to_regclass(format('%I.letter_consents', s)) IS NOT NULL THEN
        EXECUTE format('UPDATE %1$I.letters l SET doc_fonts = $1 WHERE l.doc_fonts IS NULL AND EXISTS (
          SELECT 1 FROM %1$I.letter_consents c WHERE c.letter_id = l.id AND c.answered_at IS NOT NULL)', s) USING fonts;
      END IF;
    END IF;

    IF to_regclass(format('%I.meeting_minutes', s)) IS NOT NULL THEN
      EXECUTE format('ALTER TABLE %I.meeting_minutes ADD COLUMN IF NOT EXISTS doc_fonts jsonb', s);
      IF to_regclass(format('%I.minutes_signatures', s)) IS NOT NULL THEN
        EXECUTE format('UPDATE %1$I.meeting_minutes m SET doc_fonts = $1 WHERE m.doc_fonts IS NULL AND EXISTS (
          SELECT 1 FROM %1$I.minutes_signatures g WHERE g.minutes_id = m.id AND g.signed_at IS NOT NULL)', s) USING fonts;
      END IF;
    END IF;
  END LOOP;
END $$;
