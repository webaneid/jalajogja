-- Catatan pelepasan akun anggota (docs/arsitektur-login-google.md § 9). Idempotent. WAJIB sebelum build.
-- Sengaja tanpa FK ke members/user: catatan harus tetap ada walau datanya dihapus.
BEGIN;
CREATE TABLE IF NOT EXISTS public.member_account_unlinks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  member_id uuid NOT NULL,
  old_user_id text NOT NULL,
  old_email text,
  new_email text,
  old_phone text,
  old_whatsapp text,
  account_deleted boolean NOT NULL,
  actor_type text NOT NULL CHECK (actor_type IN ('platform','tenant')),
  actor_id text NOT NULL,
  tenant_id uuid,
  reason text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_member_account_unlinks_member ON public.member_account_unlinks (member_id, created_at DESC);
COMMIT;
