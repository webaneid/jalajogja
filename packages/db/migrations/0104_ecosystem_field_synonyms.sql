-- Sinonim untuk bidang usaha lama di data produksi (docs/rencana-sinergi-anggota.md § 8.5). Idempotent.
-- Data usaha tidak diubah; pencocokan sinergi mengenali nama lama lewat sinonim.
BEGIN;
UPDATE public.ecosystem_terms t SET synonyms = (
  SELECT jsonb_agg(DISTINCT s) FROM (
    SELECT jsonb_array_elements_text(t.synonyms) AS s
    UNION SELECT unnest(m.syn)
  ) u
)
FROM (VALUES
  ('Tekstil, Konveksi & Fashion', ARRAY['tekstil', 'konveksi & fashion', 'fashion', 'konveksi dan sablon']),
  ('Kerajinan, Mebel & Dekorasi', ARRAY['kerajinan', 'mebel & dekorasi']),
  ('Software Development & SaaS', ARRAY['pengembangan aplikasi & game', 'gim']),
  ('Seni Lukis dan Illustrasi', ARRAY['seni lukis & ilustrasi']),
  ('Seni Instalasi dan Kontemporer', ARRAY['seni instalasi & kontemporer']),
  ('Kaligrafi', ARRAY['kaligrafi & tipografi']),
  ('Desainer Interior', ARRAY['desain interior']),
  ('Kemasan & Percetakan Industri', ARRAY['percetakan dan penerbitan']),
  ('Penerbit Buku', ARRAY['penerbit buku dan percetakan', 'cetak kamus harian praktis sistem judul tiga bahasa']),
  ('Peternakan & Unggas', ARRAY['peternakan', 'jual beli entog']),
  ('Keuangan Syariah & Lembaga Keuangan', ARRAY['keuangan & perbankan']),
  ('Travel & Biro Perjalanan Wisata', ARRAY['tour & travel']),
  ('Travel Haji & Umroh', ARRAY['travel umroh']),
  ('Media Digital & Publishing', ARRAY['konten digital', 'konten dan komunikasi']),
  ('Pasokan Beras/Sembako', ARRAY['beras dan katul']),
  ('Arsitek', ARRAY['arsitektur']),
  ('Penulis', ARRAY['kepenulisan kreatif & editor']),
  ('Kuliner Modern & F&B', ARRAY['kulinee']),
  ('Pesantren & Lembaga Keagamaan', ARRAY['pondok pesantren'])
) AS m(name, syn)
WHERE t.name = m.name;
COMMIT;
