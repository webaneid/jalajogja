-- Kunci edit data anggota: satu form per anggota (docs/arsitektur-anggota-upgrade.md § 9). Idempotent.
CREATE TABLE IF NOT EXISTS public.member_edit_locks (
  member_id        UUID PRIMARY KEY REFERENCES public.members(id) ON DELETE CASCADE,
  token            TEXT        NOT NULL,
  user_id          TEXT        NOT NULL,
  holder_name      TEXT        NOT NULL DEFAULT '',
  holder_tenant_id UUID,
  expires_at       TIMESTAMPTZ NOT NULL,
  version          INTEGER     NOT NULL DEFAULT 0,
  saved_token      TEXT
);
