-- Kebutuhan pribadi anggota (docs/rencana-sinergi-anggota.md § 8). Idempotent.
CREATE TABLE IF NOT EXISTS public.member_needs (
  member_id   UUID PRIMARY KEY REFERENCES public.members(id) ON DELETE CASCADE,
  needed_tags JSONB NOT NULL DEFAULT '[]'::jsonb,
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
