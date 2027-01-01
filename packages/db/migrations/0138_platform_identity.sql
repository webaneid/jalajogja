-- Identitas platform Jalakarta (terpisah dari "default_*" yang dipakai kartu anggota).
-- Aman diulang. Jalankan SEBELUM kode baru.
ALTER TABLE public.platform_settings
  ADD COLUMN IF NOT EXISTS brand_name       text NOT NULL DEFAULT 'Jalakarta',
  ADD COLUMN IF NOT EXISTS brand_logo_url   text,
  ADD COLUMN IF NOT EXISTS brand_color      text NOT NULL DEFAULT '#2563eb',
  ADD COLUMN IF NOT EXISTS contact_email    text,
  ADD COLUMN IF NOT EXISTS contact_whatsapp text,
  ADD COLUMN IF NOT EXISTS contact_address  text;
