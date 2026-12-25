-- SEO halaman Program Sinergi. Wajib sebelum kode.
ALTER TABLE public.sinergi_programs ADD COLUMN IF NOT EXISTS seo jsonb NOT NULL DEFAULT '{}'::jsonb;
