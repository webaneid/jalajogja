-- ID pelacakan dan verifikasi situs Jalakarta. Aman diulang. Jalankan SEBELUM kode baru.
ALTER TABLE public.platform_settings
  ADD COLUMN IF NOT EXISTS tracking jsonb NOT NULL DEFAULT '{}'::jsonb;
