-- Papan kebutuhan + tanda "baru" Sinergi (docs/rencana-sinergi-anggota.md § 11). Idempotent. WAJIB sebelum build.
BEGIN;
CREATE TABLE IF NOT EXISTS public.need_posts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  member_id uuid NOT NULL REFERENCES public.members(id) ON DELETE CASCADE,
  title text NOT NULL,
  body text,
  terms jsonb NOT NULL DEFAULT '[]'::jsonb,
  show_whatsapp boolean NOT NULL DEFAULT false,
  show_phone boolean NOT NULL DEFAULT false,
  show_email boolean NOT NULL DEFAULT false,
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active','closed','removed')),
  expires_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_need_posts_tenant ON public.need_posts (tenant_id, status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_need_posts_member ON public.need_posts (member_id);
CREATE TABLE IF NOT EXISTS public.need_post_reports (
  post_id uuid NOT NULL REFERENCES public.need_posts(id) ON DELETE CASCADE,
  member_id uuid NOT NULL REFERENCES public.members(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (post_id, member_id)
);
CREATE TABLE IF NOT EXISTS public.member_sinergi_seen (
  member_id uuid NOT NULL REFERENCES public.members(id) ON DELETE CASCADE,
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  board_seen_at timestamptz,
  match_seen_at timestamptz,
  PRIMARY KEY (member_id, tenant_id)
);
COMMIT;
