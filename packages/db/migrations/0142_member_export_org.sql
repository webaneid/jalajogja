-- Catat organisasi yang disaring saat IKPM Pusat mengekspor anggota. Aman diulang. Jalankan SEBELUM kode baru.
ALTER TABLE public.member_export_logs ADD COLUMN IF NOT EXISTS org_slug text;
