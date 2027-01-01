-- Pengajuan organisasi dari jalakarta.com + catatan persetujuan syarat. Aman diulang. Jalankan SEBELUM kode.
CREATE TABLE IF NOT EXISTS public.tenant_applications (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id         text NOT NULL REFERENCES public."user"(id) ON DELETE CASCADE,
  type            text NOT NULL,
  name            text NOT NULL,
  slug            text NOT NULL,
  ref_cabang_id   uuid,
  marhalah_year   integer,
  marhalah_period text,
  position        text NOT NULL,
  stambuk         text,
  domain          text,
  note            text,
  file_key        text,
  file_mime       text,
  file_name       text,
  status          text NOT NULL DEFAULT 'menunggu',
  review_note     text,
  reviewed_by     text,
  reviewed_at     timestamptz,
  tenant_id       uuid REFERENCES public.tenants(id) ON DELETE SET NULL,
  created_at      timestamptz NOT NULL DEFAULT now(),
  updated_at      timestamptz NOT NULL DEFAULT now()
);
-- Satu pengajuan berjalan per akun
CREATE UNIQUE INDEX IF NOT EXISTS tenant_applications_open ON public.tenant_applications (user_id)
  WHERE status IN ('menunggu', 'perbaikan', 'diproses');

CREATE TABLE IF NOT EXISTS public.terms_acceptances (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     text NOT NULL REFERENCES public."user"(id) ON DELETE CASCADE,
  version     text NOT NULL,
  context     text NOT NULL,
  accepted_at timestamptz NOT NULL DEFAULT now()
);
