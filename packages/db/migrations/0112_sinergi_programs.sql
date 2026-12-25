-- Program Sinergi: halaman pasar terarah (docs/rencana-program-sinergi.md). Idempotent. WAJIB sebelum build.
-- Jalankan: docker compose exec -T postgres psql -U jalakarta -d jalakarta -v ON_ERROR_STOP=1 < packages/db/migrations/0112_sinergi_programs.sql
BEGIN;
CREATE TABLE IF NOT EXISTS public.sinergi_programs (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id    uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  slug         text NOT NULL,
  title        text NOT NULL,
  excerpt      text,
  content      text,
  cover_id     uuid,            -- media tenant (lintas schema, tanpa FK)
  status       text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','published','archived')),
  published_at timestamptz,
  created_at   timestamptz NOT NULL DEFAULT now(),
  updated_at   timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, slug)
);
CREATE TABLE IF NOT EXISTS public.sinergi_program_categories (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  program_id uuid NOT NULL REFERENCES public.sinergi_programs(id) ON DELETE CASCADE,
  name       text NOT NULL,
  sort       integer NOT NULL DEFAULT 0,
  UNIQUE (program_id, name)
);
CREATE TABLE IF NOT EXISTS public.sinergi_program_listings (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  program_id    uuid NOT NULL REFERENCES public.sinergi_programs(id) ON DELETE CASCADE,
  category_id   uuid NOT NULL REFERENCES public.sinergi_program_categories(id) ON DELETE CASCADE,
  business_id   uuid NOT NULL REFERENCES public.member_businesses(id) ON DELETE CASCADE,
  member_id     uuid NOT NULL REFERENCES public.members(id) ON DELETE CASCADE,
  offer         text NOT NULL,
  status        text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','hidden')),
  filled_by     text NOT NULL CHECK (filled_by IN ('member','admin')),
  wa_consent_at timestamptz,
  wa_consent_number text,
  approved_at   timestamptz,
  created_at    timestamptz NOT NULL DEFAULT now(),
  updated_at    timestamptz NOT NULL DEFAULT now(),
  UNIQUE (program_id, business_id, category_id)
);
CREATE INDEX IF NOT EXISTS idx_sinergi_listings_member ON public.sinergi_program_listings (member_id);
CREATE TABLE IF NOT EXISTS public.sinergi_program_inquiries (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  program_id  uuid NOT NULL REFERENCES public.sinergi_programs(id) ON DELETE CASCADE,
  category_id uuid NOT NULL REFERENCES public.sinergi_program_categories(id) ON DELETE CASCADE,
  name        text NOT NULL,
  whatsapp    text NOT NULL,
  message     text NOT NULL,
  created_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_sinergi_inquiries_program ON public.sinergi_program_inquiries (program_id, created_at DESC);
CREATE TABLE IF NOT EXISTS public.sinergi_program_clicks (
  listing_id uuid NOT NULL REFERENCES public.sinergi_program_listings(id) ON DELETE CASCADE,
  day        date NOT NULL,
  total      integer NOT NULL DEFAULT 0,
  PRIMARY KEY (listing_id, day)
);
COMMIT;
