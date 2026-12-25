-- Merek, GTIN/ISBN, kondisi produk (untuk Google produk) — docs/rencana-audit-seo.md § 9 tahap 3.
-- WAJIB dijalankan SEBELUM build/restart. Aman diulang.
DO $$
DECLARE s text;
BEGIN
  FOR s IN SELECT nspname FROM pg_namespace WHERE nspname LIKE 'tenant\_%' LOOP
    IF to_regclass(format('%I.products', s)) IS NOT NULL THEN
      EXECUTE format('ALTER TABLE %I.products
        ADD COLUMN IF NOT EXISTS brand text,
        ADD COLUMN IF NOT EXISTS gtin text,
        ADD COLUMN IF NOT EXISTS condition text NOT NULL DEFAULT ''new''', s);
    END IF;
  END LOOP;
END $$;
