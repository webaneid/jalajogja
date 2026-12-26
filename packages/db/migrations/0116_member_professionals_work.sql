-- Profesional diperluas: ASN / Pegawai / Pendidik (docs/arsitektur-profesional.md § 14).
-- Schema public — jalankan SEKALI, hanya menambah, aman diulang. WAJIB sebelum kode baru.
-- Jalankan: docker compose exec -T postgres psql -U jalakarta -d jalakarta < packages/db/migrations/0116_member_professionals_work.sql

ALTER TABLE public.member_professionals ADD COLUMN IF NOT EXISTS offers_service   BOOLEAN; -- NULL = data lama
ALTER TABLE public.member_professionals ADD COLUMN IF NOT EXISTS position         TEXT;
ALTER TABLE public.member_professionals ADD COLUMN IF NOT EXISTS education_level  TEXT;
ALTER TABLE public.member_professionals ADD COLUMN IF NOT EXISTS teaching_subject TEXT;

ALTER TABLE public.member_professionals
  DROP CONSTRAINT IF EXISTS member_professionals_employment_type_check;
ALTER TABLE public.member_professionals
  ADD CONSTRAINT member_professionals_employment_type_check
  CHECK (employment_type IN (
    'ASN/PPPK', 'Honorer', 'TNI/Polri', 'Pegawai BUMN/BUMD', 'Pegawai Swasta', 'Yayasan/Pesantren/Lembaga',
    'Praktik Mandiri', 'Freelance/Konsultan Lepas', 'Pemilik Firma/Klinik/Kantor',
    'Karyawan/Pegawai' -- nilai lama, tidak ditawarkan untuk isian baru
  ));
