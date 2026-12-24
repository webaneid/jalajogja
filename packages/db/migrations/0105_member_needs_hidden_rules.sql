-- Saran sinergi yang disembunyikan anggota (docs/rencana-sinergi-anggota.md § 9). Idempotent.
ALTER TABLE public.member_needs ADD COLUMN IF NOT EXISTS hidden_rules JSONB NOT NULL DEFAULT '[]'::jsonb;
