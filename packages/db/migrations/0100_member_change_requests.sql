-- Permintaan perubahan data anggota oleh admin (ADR-0007). Idempotent.
CREATE TABLE IF NOT EXISTS public.member_change_requests (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  member_id         UUID NOT NULL REFERENCES public.members(id) ON DELETE CASCADE,
  tenant_id         UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  requested_by      TEXT NOT NULL,
  requested_by_name TEXT NOT NULL DEFAULT '',
  changes           JSONB NOT NULL DEFAULT '{}'::jsonb,
  status            TEXT NOT NULL DEFAULT 'pending',  -- pending|approved|rejected|cancelled|stale|notice
  expires_at        TIMESTAMPTZ NOT NULL,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  decided_at        TIMESTAMPTZ
);
CREATE UNIQUE INDEX IF NOT EXISTS member_change_requests_pending_uq
  ON public.member_change_requests (member_id, tenant_id) WHERE status = 'pending';
CREATE INDEX IF NOT EXISTS member_change_requests_member_idx
  ON public.member_change_requests (member_id, tenant_id, created_at DESC);
