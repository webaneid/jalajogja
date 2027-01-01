-- Ringkasan angka yang dibekukan bersama Laporan Tahunan, ditampilkan di halaman verifikasi QR
-- (docs/rencana-laporan-tahunan.md). Semua schema tenant; aman diulang. WAJIB sebelum kode baru, sesudah 0135.
-- Jalankan: docker compose exec -T postgres psql -U jalakarta -d jalakarta -v ON_ERROR_STOP=1 < packages/db/migrations/0136_report_final_summary.sql
DO $$
DECLARE s text;
BEGIN
  FOR s IN SELECT nspname FROM pg_namespace WHERE nspname LIKE 'tenant\_%' LOOP
    IF to_regclass(format('%I.report_finals', s)) IS NULL THEN CONTINUE; END IF;
    EXECUTE format('ALTER TABLE %I.report_finals ADD COLUMN IF NOT EXISTS summary jsonb', s);
  END LOOP;
END $$;
