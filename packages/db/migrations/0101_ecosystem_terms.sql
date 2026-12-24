-- Kamus istilah sinergi (docs/rencana-sinergi-anggota.md § 7). Idempotent.
BEGIN;
CREATE TABLE IF NOT EXISTS public.ecosystem_terms (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name        TEXT NOT NULL,
  group_name  TEXT NOT NULL DEFAULT 'Lainnya',
  synonyms    JSONB NOT NULL DEFAULT '[]'::jsonb,
  status      TEXT NOT NULL DEFAULT 'usulan',
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS ecosystem_terms_name_uq ON public.ecosystem_terms (lower(name));

INSERT INTO public.ecosystem_terms (name, group_name, synonyms, status) VALUES
  ('Web Design', 'Teknologi & Informasi', '["web designer","desain web","website","pembuatan website","jasa website","bikin web","web developer"]'::jsonb, 'resmi'),
  ('Desain Grafis', 'Kreatif', '["desainer grafis","desain komunikasi visual","desainer grafis / komunikasi visual","desain logo","dkv"]'::jsonb, 'resmi'),
  ('Notaris', 'Legalitas & Administrasi', '["ppat","akta","akta pendirian","notaris ppat"]'::jsonb, 'resmi'),
  ('Konsultasi Legal & Perizinan', 'Legalitas & Administrasi', '["konsultan legalitas","perizinan","konsultan pendirian pt/cv","konsultan legalitas yayasan","badan hukum"]'::jsonb, 'resmi'),
  ('Analis Keuangan', 'Jasa Usaha & Keuangan', '["analisis keuangan","financial analyst"]'::jsonb, 'resmi'),
  ('Keuangan, Akuntansi & Pajak', 'Jasa Usaha & Keuangan', '["akuntan","konsultan pajak","pembukuan","jasa akuntansi & pajak"]'::jsonb, 'resmi'),
  ('Pertanian Tanaman Pangan & Hortikultura', 'Pertanian, Peternakan & Perikanan', '[]'::jsonb, 'resmi'),
  ('AgriTech & Smart Farming', 'Pertanian, Peternakan & Perikanan', '[]'::jsonb, 'resmi'),
  ('Peternakan & Unggas', 'Pertanian, Peternakan & Perikanan', '[]'::jsonb, 'resmi'),
  ('Perikanan & Budidaya (Aquaculture)', 'Pertanian, Peternakan & Perikanan', '[]'::jsonb, 'resmi'),
  ('Perkebunan & Komoditas Ekspor', 'Pertanian, Peternakan & Perikanan', '[]'::jsonb, 'resmi'),
  ('Pangan Terolah & Maklon F&B', 'Manufaktur & Pengolahan', '[]'::jsonb, 'resmi'),
  ('Tekstil, Konveksi & Fashion', 'Manufaktur & Pengolahan', '[]'::jsonb, 'resmi'),
  ('Kemasan & Percetakan Industri', 'Manufaktur & Pengolahan', '[]'::jsonb, 'resmi'),
  ('Kerajinan, Mebel & Dekorasi', 'Manufaktur & Pengolahan', '[]'::jsonb, 'resmi'),
  ('Kimia Rumah Tangga & Kosmetik', 'Manufaktur & Pengolahan', '[]'::jsonb, 'resmi'),
  ('Kuliner Modern & F&B', 'Perdagangan, Ritel & F&B', '[]'::jsonb, 'resmi'),
  ('Restoran & Rumah Makan', 'Perdagangan, Ritel & F&B', '[]'::jsonb, 'resmi'),
  ('Toko Ritel & Minimarket', 'Perdagangan, Ritel & F&B', '[]'::jsonb, 'resmi'),
  ('Distribusi Grosir Sembako', 'Perdagangan, Ritel & F&B', '[]'::jsonb, 'resmi'),
  ('E-commerce & Social Commerce', 'Perdagangan, Ritel & F&B', '[]'::jsonb, 'resmi'),
  ('Perlengkapan Rumah & Harian', 'Perdagangan, Ritel & F&B', '[]'::jsonb, 'resmi'),
  ('Software Development & SaaS', 'Teknologi & Informasi', '[]'::jsonb, 'resmi'),
  ('Infrastruktur IT & Keamanan', 'Teknologi & Informasi', '[]'::jsonb, 'resmi'),
  ('Pemasaran Digital & Analytics', 'Teknologi & Informasi', '[]'::jsonb, 'resmi'),
  ('Media Digital & Publishing', 'Teknologi & Informasi', '[]'::jsonb, 'resmi'),
  ('Penerbit Buku', 'Teknologi & Informasi', '[]'::jsonb, 'resmi'),
  ('Event', 'Kreatif', '[]'::jsonb, 'resmi'),
  ('Kaligrafi', 'Kreatif', '[]'::jsonb, 'resmi'),
  ('Seni Teater dan Sastra', 'Kreatif', '[]'::jsonb, 'resmi'),
  ('Seni Media Rekam', 'Kreatif', '[]'::jsonb, 'resmi'),
  ('Seni Lukis dan Illustrasi', 'Kreatif', '[]'::jsonb, 'resmi'),
  ('Seni Musik', 'Kreatif', '[]'::jsonb, 'resmi'),
  ('Seni Instalasi dan Kontemporer', 'Kreatif', '[]'::jsonb, 'resmi'),
  ('Seni Kriya', 'Kreatif', '[]'::jsonb, 'resmi'),
  ('Jasa Ekspedisi & Kurir', 'Logistik, Transportasi & Konstruksi', '[]'::jsonb, 'resmi'),
  ('Bengkel Mobil', 'Logistik, Transportasi & Konstruksi', '[]'::jsonb, 'resmi'),
  ('Bengkel Motor', 'Logistik, Transportasi & Konstruksi', '[]'::jsonb, 'resmi'),
  ('Travel & Biro Perjalanan Wisata', 'Logistik, Transportasi & Konstruksi', '[]'::jsonb, 'resmi'),
  ('Travel Haji & Umroh', 'Logistik, Transportasi & Konstruksi', '[]'::jsonb, 'resmi'),
  ('Pergudangan & Fulfillment', 'Logistik, Transportasi & Konstruksi', '[]'::jsonb, 'resmi'),
  ('Kontraktor & Jasa Konstruksi', 'Logistik, Transportasi & Konstruksi', '[]'::jsonb, 'resmi'),
  ('Bahan Bangunan & Material', 'Logistik, Transportasi & Konstruksi', '[]'::jsonb, 'resmi'),
  ('Properti & Sewa Lahan', 'Logistik, Transportasi & Konstruksi', '[]'::jsonb, 'resmi'),
  ('Keuangan Syariah & Lembaga Keuangan', 'Jasa Usaha & Keuangan', '[]'::jsonb, 'resmi'),
  ('Konsultan Manajemen & SDM', 'Jasa Usaha & Keuangan', '[]'::jsonb, 'resmi'),
  ('Riset, Bisnis & Sertifikasi ISO', 'Jasa Usaha & Keuangan', '[]'::jsonb, 'resmi'),
  ('Pesantren & Lembaga Keagamaan', 'Pendidikan & Pelatihan', '[]'::jsonb, 'resmi'),
  ('Pendidikan Formal (Sekolah & Perguruan Tinggi)', 'Pendidikan & Pelatihan', '[]'::jsonb, 'resmi'),
  ('EdTech & Platform Belajar Digital', 'Pendidikan & Pelatihan', '[]'::jsonb, 'resmi'),
  ('Pelatihan Vokasi & Bootcamps', 'Pendidikan & Pelatihan', '[]'::jsonb, 'resmi'),
  ('Pengembangan Karir & Mentoring', 'Pendidikan & Pelatihan', '[]'::jsonb, 'resmi'),
  ('Rumah Sakit', 'Kesehatan, Farmasi & Herbal', '[]'::jsonb, 'resmi'),
  ('Fasilitas Kesehatan & Klinik', 'Kesehatan, Farmasi & Herbal', '[]'::jsonb, 'resmi'),
  ('Produsen & Distributor Herbal / Thibbun Nabawi', 'Kesehatan, Farmasi & Herbal', '[]'::jsonb, 'resmi'),
  ('Apotek & Farmasi', 'Kesehatan, Farmasi & Herbal', '[]'::jsonb, 'resmi'),
  ('Alat Kesehatan & Sterilisasi', 'Kesehatan, Farmasi & Herbal', '[]'::jsonb, 'resmi'),
  ('Layanan Telehealth & Wellness', 'Kesehatan, Farmasi & Herbal', '[]'::jsonb, 'resmi'),
  ('Energi Terbarukan (Renewable Energy)', 'Sumber Daya Alam & Energi', '[]'::jsonb, 'resmi'),
  ('Pengolahan Limbah & Daur Ulang', 'Sumber Daya Alam & Energi', '[]'::jsonb, 'resmi'),
  ('Bahan Bakar & Distribusi Energi', 'Sumber Daya Alam & Energi', '[]'::jsonb, 'resmi'),
  ('Pertambangan & Penggalian', 'Sumber Daya Alam & Energi', '[]'::jsonb, 'resmi'),
  ('Dokter Umum', 'Profesi: Kesehatan', '[]'::jsonb, 'resmi'),
  ('Dokter Spesialis', 'Profesi: Kesehatan', '[]'::jsonb, 'resmi'),
  ('Dokter Gigi', 'Profesi: Kesehatan', '[]'::jsonb, 'resmi'),
  ('Perawat', 'Profesi: Kesehatan', '[]'::jsonb, 'resmi'),
  ('Bidan', 'Profesi: Kesehatan', '[]'::jsonb, 'resmi'),
  ('Apoteker', 'Profesi: Kesehatan', '[]'::jsonb, 'resmi'),
  ('Dokter Hewan', 'Profesi: Kesehatan', '[]'::jsonb, 'resmi'),
  ('Ahli Gizi', 'Profesi: Kesehatan', '[]'::jsonb, 'resmi'),
  ('Fisioterapis', 'Profesi: Kesehatan', '[]'::jsonb, 'resmi'),
  ('Pengacara / Advokat', 'Profesi: Hukum, Sosial & Budaya', '[]'::jsonb, 'resmi'),
  ('Hakim', 'Profesi: Hukum, Sosial & Budaya', '[]'::jsonb, 'resmi'),
  ('Jaksa', 'Profesi: Hukum, Sosial & Budaya', '[]'::jsonb, 'resmi'),
  ('Psikolog', 'Profesi: Hukum, Sosial & Budaya', '[]'::jsonb, 'resmi'),
  ('Jurnalis / Wartawan', 'Profesi: Hukum, Sosial & Budaya', '[]'::jsonb, 'resmi'),
  ('Penulis', 'Profesi: Hukum, Sosial & Budaya', '[]'::jsonb, 'resmi'),
  ('Pekerja Sosial', 'Profesi: Hukum, Sosial & Budaya', '[]'::jsonb, 'resmi'),
  ('Insinyur Sipil', 'Profesi: Sains, Teknik & Rekayasa', '[]'::jsonb, 'resmi'),
  ('Insinyur Mesin', 'Profesi: Sains, Teknik & Rekayasa', '[]'::jsonb, 'resmi'),
  ('Insinyur Elektro', 'Profesi: Sains, Teknik & Rekayasa', '[]'::jsonb, 'resmi'),
  ('Insinyur Industri', 'Profesi: Sains, Teknik & Rekayasa', '[]'::jsonb, 'resmi'),
  ('Arsitek', 'Profesi: Sains, Teknik & Rekayasa', '[]'::jsonb, 'resmi'),
  ('Perencana Wilayah & Kota', 'Profesi: Sains, Teknik & Rekayasa', '[]'::jsonb, 'resmi'),
  ('Peneliti Sains', 'Profesi: Sains, Teknik & Rekayasa', '[]'::jsonb, 'resmi'),
  ('Konsultan Manajemen', 'Profesi: Bisnis, Keuangan & Manajemen', '[]'::jsonb, 'resmi'),
  ('Aktuaris', 'Profesi: Bisnis, Keuangan & Manajemen', '[]'::jsonb, 'resmi'),
  ('Auditor', 'Profesi: Bisnis, Keuangan & Manajemen', '[]'::jsonb, 'resmi'),
  ('Guru', 'Profesi: Pendidikan & Akademik', '[]'::jsonb, 'resmi'),
  ('Dosen', 'Profesi: Pendidikan & Akademik', '[]'::jsonb, 'resmi'),
  ('Peneliti / Akademisi', 'Profesi: Pendidikan & Akademik', '[]'::jsonb, 'resmi'),
  ('Instruktur / Trainer', 'Profesi: Pendidikan & Akademik', '[]'::jsonb, 'resmi'),
  ('Software Engineer / Developer', 'Profesi: Teknologi Informasi', '[]'::jsonb, 'resmi'),
  ('Data Scientist / Analyst', 'Profesi: Teknologi Informasi', '[]'::jsonb, 'resmi'),
  ('System Analyst', 'Profesi: Teknologi Informasi', '[]'::jsonb, 'resmi'),
  ('IT Consultant', 'Profesi: Teknologi Informasi', '[]'::jsonb, 'resmi'),
  ('Cyber Security Specialist', 'Profesi: Teknologi Informasi', '[]'::jsonb, 'resmi'),
  ('Kaligrafer', 'Profesi: Kreatif', '[]'::jsonb, 'resmi'),
  ('Desainer Interior', 'Profesi: Kreatif', '[]'::jsonb, 'resmi'),
  ('Aktor/Aktris Teater', 'Profesi: Kreatif', '[]'::jsonb, 'resmi'),
  ('Penulis Sastra / Sastrawan', 'Profesi: Kreatif', '[]'::jsonb, 'resmi'),
  ('Fotografer', 'Profesi: Kreatif', '[]'::jsonb, 'resmi'),
  ('Videografer / Sutradara Film', 'Profesi: Kreatif', '[]'::jsonb, 'resmi'),
  ('Editor Video/Audio', 'Profesi: Kreatif', '[]'::jsonb, 'resmi'),
  ('Pelukis', 'Profesi: Kreatif', '[]'::jsonb, 'resmi'),
  ('Ilustrator', 'Profesi: Kreatif', '[]'::jsonb, 'resmi'),
  ('Musisi', 'Profesi: Kreatif', '[]'::jsonb, 'resmi'),
  ('Vokalis / Penyanyi', 'Profesi: Kreatif', '[]'::jsonb, 'resmi'),
  ('Komposer / Arranger', 'Profesi: Kreatif', '[]'::jsonb, 'resmi'),
  ('Seniman Instalasi & Kontemporer', 'Profesi: Kreatif', '[]'::jsonb, 'resmi'),
  ('Perajin / Pengrajin Kriya', 'Profesi: Kreatif', '[]'::jsonb, 'resmi'),
  ('Guru Bahasa Inggris', 'Pendidikan & Pelatihan', '[]'::jsonb, 'resmi'),
  ('Guru Bahasa Arab', 'Pendidikan & Pelatihan', '[]'::jsonb, 'resmi'),
  ('Pengajar / Instruktur Vokasi', 'Pendidikan & Pelatihan', '[]'::jsonb, 'resmi'),
  ('Mentor / Pembina Santri', 'Pendidikan & Pelatihan', '[]'::jsonb, 'resmi'),
  ('Pasokan Beras/Sembako', 'Pengadaan & Pasokan', '[]'::jsonb, 'resmi'),
  ('Pengadaan Komputer/Lab', 'Pengadaan & Pasokan', '[]'::jsonb, 'resmi'),
  ('Seragam & Perlengkapan Santri', 'Pengadaan & Pasokan', '[]'::jsonb, 'resmi'),
  ('Percetakan & ATK', 'Pengadaan & Pasokan', '[]'::jsonb, 'resmi'),
  ('Kelebihan Lahan/Aset Menganggur', 'Aset & Fasilitas', '[]'::jsonb, 'resmi'),
  ('Ruang/Aula untuk Disewa', 'Aset & Fasilitas', '[]'::jsonb, 'resmi'),
  ('Produk Santri/Usaha untuk Dijual', 'Aset & Fasilitas', '[]'::jsonb, 'resmi'),
  ('Jasa Ekspedisi/Logistik', 'Logistik, Transportasi & Konstruksi', '[]'::jsonb, 'resmi')
ON CONFLICT DO NOTHING;

-- Tag lama yang tidak dikenal → usulan
INSERT INTO public.ecosystem_terms (name)
SELECT DISTINCT ON (lower(btrim(v))) btrim(v) FROM (
  SELECT jsonb_array_elements_text(offered_tags) AS v FROM public.member_businesses
  UNION ALL
  SELECT jsonb_array_elements_text(needed_tags) AS v FROM public.member_businesses
  UNION ALL
  SELECT jsonb_array_elements_text(offered_tags) AS v FROM public.member_professionals
  UNION ALL
  SELECT jsonb_array_elements_text(needed_tags) AS v FROM public.member_professionals
  UNION ALL
  SELECT jsonb_array_elements_text(offered_tags) AS v FROM public.member_owned_pesantren
  UNION ALL
  SELECT jsonb_array_elements_text(needed_tags) AS v FROM public.member_owned_pesantren
) x
WHERE btrim(v) <> '' AND NOT EXISTS (
  SELECT 1 FROM public.ecosystem_terms t WHERE lower(t.name) = lower(btrim(x.v)) OR t.synonyms ? lower(btrim(x.v)))
ORDER BY lower(btrim(v))
ON CONFLICT DO NOTHING;

-- Rapikan tag lama ke nama resmi (buang ganda)
UPDATE public.member_businesses e SET offered_tags = (
  SELECT COALESCE(jsonb_agg(n ORDER BY o), '[]'::jsonb) FROM (
    SELECT COALESCE(t.name, btrim(x.v)) AS n, min(x.o) AS o
    FROM jsonb_array_elements_text(e.offered_tags) WITH ORDINALITY AS x(v, o)
    LEFT JOIN LATERAL (SELECT name FROM public.ecosystem_terms t
      WHERE lower(t.name) = lower(btrim(x.v)) OR t.synonyms ? lower(btrim(x.v))
      ORDER BY (lower(t.name) = lower(btrim(x.v))) DESC LIMIT 1) t ON true
    WHERE btrim(x.v) <> ''
    GROUP BY 1
  ) s
) WHERE jsonb_array_length(e.offered_tags) > 0;

UPDATE public.member_businesses e SET needed_tags = (
  SELECT COALESCE(jsonb_agg(n ORDER BY o), '[]'::jsonb) FROM (
    SELECT COALESCE(t.name, btrim(x.v)) AS n, min(x.o) AS o
    FROM jsonb_array_elements_text(e.needed_tags) WITH ORDINALITY AS x(v, o)
    LEFT JOIN LATERAL (SELECT name FROM public.ecosystem_terms t
      WHERE lower(t.name) = lower(btrim(x.v)) OR t.synonyms ? lower(btrim(x.v))
      ORDER BY (lower(t.name) = lower(btrim(x.v))) DESC LIMIT 1) t ON true
    WHERE btrim(x.v) <> ''
    GROUP BY 1
  ) s
) WHERE jsonb_array_length(e.needed_tags) > 0;

UPDATE public.member_professionals e SET offered_tags = (
  SELECT COALESCE(jsonb_agg(n ORDER BY o), '[]'::jsonb) FROM (
    SELECT COALESCE(t.name, btrim(x.v)) AS n, min(x.o) AS o
    FROM jsonb_array_elements_text(e.offered_tags) WITH ORDINALITY AS x(v, o)
    LEFT JOIN LATERAL (SELECT name FROM public.ecosystem_terms t
      WHERE lower(t.name) = lower(btrim(x.v)) OR t.synonyms ? lower(btrim(x.v))
      ORDER BY (lower(t.name) = lower(btrim(x.v))) DESC LIMIT 1) t ON true
    WHERE btrim(x.v) <> ''
    GROUP BY 1
  ) s
) WHERE jsonb_array_length(e.offered_tags) > 0;

UPDATE public.member_professionals e SET needed_tags = (
  SELECT COALESCE(jsonb_agg(n ORDER BY o), '[]'::jsonb) FROM (
    SELECT COALESCE(t.name, btrim(x.v)) AS n, min(x.o) AS o
    FROM jsonb_array_elements_text(e.needed_tags) WITH ORDINALITY AS x(v, o)
    LEFT JOIN LATERAL (SELECT name FROM public.ecosystem_terms t
      WHERE lower(t.name) = lower(btrim(x.v)) OR t.synonyms ? lower(btrim(x.v))
      ORDER BY (lower(t.name) = lower(btrim(x.v))) DESC LIMIT 1) t ON true
    WHERE btrim(x.v) <> ''
    GROUP BY 1
  ) s
) WHERE jsonb_array_length(e.needed_tags) > 0;

UPDATE public.member_owned_pesantren e SET offered_tags = (
  SELECT COALESCE(jsonb_agg(n ORDER BY o), '[]'::jsonb) FROM (
    SELECT COALESCE(t.name, btrim(x.v)) AS n, min(x.o) AS o
    FROM jsonb_array_elements_text(e.offered_tags) WITH ORDINALITY AS x(v, o)
    LEFT JOIN LATERAL (SELECT name FROM public.ecosystem_terms t
      WHERE lower(t.name) = lower(btrim(x.v)) OR t.synonyms ? lower(btrim(x.v))
      ORDER BY (lower(t.name) = lower(btrim(x.v))) DESC LIMIT 1) t ON true
    WHERE btrim(x.v) <> ''
    GROUP BY 1
  ) s
) WHERE jsonb_array_length(e.offered_tags) > 0;

UPDATE public.member_owned_pesantren e SET needed_tags = (
  SELECT COALESCE(jsonb_agg(n ORDER BY o), '[]'::jsonb) FROM (
    SELECT COALESCE(t.name, btrim(x.v)) AS n, min(x.o) AS o
    FROM jsonb_array_elements_text(e.needed_tags) WITH ORDINALITY AS x(v, o)
    LEFT JOIN LATERAL (SELECT name FROM public.ecosystem_terms t
      WHERE lower(t.name) = lower(btrim(x.v)) OR t.synonyms ? lower(btrim(x.v))
      ORDER BY (lower(t.name) = lower(btrim(x.v))) DESC LIMIT 1) t ON true
    WHERE btrim(x.v) <> ''
    GROUP BY 1
  ) s
) WHERE jsonb_array_length(e.needed_tags) > 0;
COMMIT;
