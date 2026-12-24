-- Perapian istilah usulan dari data produksi (docs/rencana-sinergi-anggota.md § 7.2). Idempotent.
BEGIN;

-- Istilah resmi baru (yang sudah ada sebagai usulan dinaikkan jadi resmi)
INSERT INTO public.ecosystem_terms (name, group_name, synonyms, status) VALUES
  ('Sablon, Kaos & Jersey', 'Manufaktur & Pengolahan', '[]'::jsonb, 'resmi'),
  ('Konsultasi Hukum Waris Islam', 'Legalitas & Administrasi', '["hukum waris","waris"]'::jsonb, 'resmi'),
  ('Bekam', 'Kesehatan, Farmasi & Herbal', '[]'::jsonb, 'resmi')
ON CONFLICT ((lower(name))) DO UPDATE
  SET group_name = EXCLUDED.group_name, status = 'resmi',
      synonyms = CASE WHEN public.ecosystem_terms.status = 'resmi' THEN public.ecosystem_terms.synonyms ELSE EXCLUDED.synonyms END;

-- Peta istilah lama → resmi (NULL = dibuang)
DROP TABLE IF EXISTS term_map;
CREATE TEMP TABLE term_map (old TEXT PRIMARY KEY, new TEXT) ON COMMIT DROP;
INSERT INTO term_map VALUES
  ('-', NULL),
  ('design interior', 'Desainer Interior'),
  ('interior', 'Desainer Interior'),
  ('jasa desain', 'Desain Grafis'),
  ('layout', 'Desain Grafis'),
  ('web & mobile app development', 'Software Development & SaaS'),
  ('pakaian jadi untuk semua jenis fashion', 'Tekstil, Konveksi & Fashion'),
  ('owner brand dan fashion retailer', 'Tekstil, Konveksi & Fashion'),
  ('jersey', 'Sablon, Kaos & Jersey'),
  ('kaos', 'Sablon, Kaos & Jersey'),
  ('sablon', 'Sablon, Kaos & Jersey'),
  ('edukasi hukum waris islam', 'Konsultasi Hukum Waris Islam'),
  ('mediasi sengketa waris', 'Konsultasi Hukum Waris Islam'),
  ('pendampingan ligitasi / non-ligitasi', 'Pengacara / Advokat'),
  ('penulisan', 'Penulis'),
  ('penyusunan buku', 'Penulis'),
  ('editor', 'Penulis'),
  ('mural', 'Seni Lukis dan Illustrasi'),
  ('terapi bekam', 'Bekam'),
  ('klien hukum waris islam', NULL),
  ('klien sengketa waris', NULL),
  ('pembelajar hukum waris islam', NULL),
  ('pasien bekam', NULL);

UPDATE public.member_businesses e SET offered_tags = (
  SELECT COALESCE(jsonb_agg(n ORDER BY o), '[]'::jsonb) FROM (
    SELECT CASE WHEN m.old IS NULL THEN x.v ELSE m.new END AS n, min(x.o) AS o
    FROM jsonb_array_elements_text(e.offered_tags) WITH ORDINALITY AS x(v, o)
    LEFT JOIN term_map m ON m.old = lower(btrim(x.v))
    GROUP BY 1
  ) s WHERE n IS NOT NULL
) WHERE EXISTS (
  SELECT 1 FROM jsonb_array_elements_text(e.offered_tags) v JOIN term_map m ON m.old = lower(btrim(v))
);

UPDATE public.member_businesses e SET needed_tags = (
  SELECT COALESCE(jsonb_agg(n ORDER BY o), '[]'::jsonb) FROM (
    SELECT CASE WHEN m.old IS NULL THEN x.v ELSE m.new END AS n, min(x.o) AS o
    FROM jsonb_array_elements_text(e.needed_tags) WITH ORDINALITY AS x(v, o)
    LEFT JOIN term_map m ON m.old = lower(btrim(x.v))
    GROUP BY 1
  ) s WHERE n IS NOT NULL
) WHERE EXISTS (
  SELECT 1 FROM jsonb_array_elements_text(e.needed_tags) v JOIN term_map m ON m.old = lower(btrim(v))
);

UPDATE public.member_professionals e SET offered_tags = (
  SELECT COALESCE(jsonb_agg(n ORDER BY o), '[]'::jsonb) FROM (
    SELECT CASE WHEN m.old IS NULL THEN x.v ELSE m.new END AS n, min(x.o) AS o
    FROM jsonb_array_elements_text(e.offered_tags) WITH ORDINALITY AS x(v, o)
    LEFT JOIN term_map m ON m.old = lower(btrim(x.v))
    GROUP BY 1
  ) s WHERE n IS NOT NULL
) WHERE EXISTS (
  SELECT 1 FROM jsonb_array_elements_text(e.offered_tags) v JOIN term_map m ON m.old = lower(btrim(v))
);

UPDATE public.member_professionals e SET needed_tags = (
  SELECT COALESCE(jsonb_agg(n ORDER BY o), '[]'::jsonb) FROM (
    SELECT CASE WHEN m.old IS NULL THEN x.v ELSE m.new END AS n, min(x.o) AS o
    FROM jsonb_array_elements_text(e.needed_tags) WITH ORDINALITY AS x(v, o)
    LEFT JOIN term_map m ON m.old = lower(btrim(x.v))
    GROUP BY 1
  ) s WHERE n IS NOT NULL
) WHERE EXISTS (
  SELECT 1 FROM jsonb_array_elements_text(e.needed_tags) v JOIN term_map m ON m.old = lower(btrim(v))
);

UPDATE public.member_owned_pesantren e SET offered_tags = (
  SELECT COALESCE(jsonb_agg(n ORDER BY o), '[]'::jsonb) FROM (
    SELECT CASE WHEN m.old IS NULL THEN x.v ELSE m.new END AS n, min(x.o) AS o
    FROM jsonb_array_elements_text(e.offered_tags) WITH ORDINALITY AS x(v, o)
    LEFT JOIN term_map m ON m.old = lower(btrim(x.v))
    GROUP BY 1
  ) s WHERE n IS NOT NULL
) WHERE EXISTS (
  SELECT 1 FROM jsonb_array_elements_text(e.offered_tags) v JOIN term_map m ON m.old = lower(btrim(v))
);

UPDATE public.member_owned_pesantren e SET needed_tags = (
  SELECT COALESCE(jsonb_agg(n ORDER BY o), '[]'::jsonb) FROM (
    SELECT CASE WHEN m.old IS NULL THEN x.v ELSE m.new END AS n, min(x.o) AS o
    FROM jsonb_array_elements_text(e.needed_tags) WITH ORDINALITY AS x(v, o)
    LEFT JOIN term_map m ON m.old = lower(btrim(x.v))
    GROUP BY 1
  ) s WHERE n IS NOT NULL
) WHERE EXISTS (
  SELECT 1 FROM jsonb_array_elements_text(e.needed_tags) v JOIN term_map m ON m.old = lower(btrim(v))
);

-- Nama lama jadi sinonim supaya ketikan berikutnya otomatis ke nama resmi
UPDATE public.ecosystem_terms t SET synonyms = (
  SELECT jsonb_agg(DISTINCT s) FROM (
    SELECT jsonb_array_elements_text(t.synonyms) AS s
    UNION SELECT old FROM term_map WHERE new = t.name
  ) u
) WHERE t.name IN (SELECT new FROM term_map WHERE new IS NOT NULL);

DELETE FROM public.ecosystem_terms
WHERE status = 'usulan' AND lower(name) IN (SELECT old FROM term_map);
COMMIT;
