-- Satukan nama bidang usaha yang terpotong di koma oleh import lama (docs/rencana-sinergi-anggota.md § 10).
-- Hanya dua nama resmi yang mengandung koma. Nilai asli disimpan dulu. Idempotent.
BEGIN;

CREATE TABLE IF NOT EXISTS public._backup_0107_business_fields AS
  SELECT id, business_fields FROM public.member_businesses WHERE false;

DROP TABLE IF EXISTS field_map;
CREATE TEMP TABLE field_map (old TEXT PRIMARY KEY, new TEXT NOT NULL) ON COMMIT DROP;
INSERT INTO field_map VALUES
  ('tekstil',          'Tekstil, Konveksi & Fashion'),
  ('konveksi & fashion', 'Tekstil, Konveksi & Fashion'),
  ('kerajinan',        'Kerajinan, Mebel & Dekorasi'),
  ('mebel & dekorasi', 'Kerajinan, Mebel & Dekorasi');

INSERT INTO public._backup_0107_business_fields
SELECT e.id, e.business_fields FROM public.member_businesses e
WHERE EXISTS (SELECT 1 FROM jsonb_array_elements_text(e.business_fields) v JOIN field_map m ON m.old = lower(btrim(v)))
  AND NOT EXISTS (SELECT 1 FROM public._backup_0107_business_fields b WHERE b.id = e.id);

-- Urutan dipertahankan; duplikat hasil penggabungan dibuang
UPDATE public.member_businesses e SET business_fields = (
  SELECT COALESCE(jsonb_agg(n ORDER BY o), '[]'::jsonb) FROM (
    SELECT COALESCE(m.new, x.v) AS n, min(x.o) AS o
    FROM jsonb_array_elements_text(e.business_fields) WITH ORDINALITY AS x(v, o)
    LEFT JOIN field_map m ON m.old = lower(btrim(x.v))
    GROUP BY 1
  ) s
) WHERE EXISTS (
  SELECT 1 FROM jsonb_array_elements_text(e.business_fields) v JOIN field_map m ON m.old = lower(btrim(v))
);

SELECT count(*) AS usaha_dirapikan FROM public._backup_0107_business_fields;
COMMIT;
