-- Kode aktivasi / reset akun anggota (ADR-0006). Idempotent.
CREATE TABLE IF NOT EXISTS public.account_activation_codes (
  member_id  UUID PRIMARY KEY REFERENCES public.members(id) ON DELETE CASCADE,
  code_hash  TEXT        NOT NULL,
  link_id    UUID        NOT NULL UNIQUE,   -- pengenal di alamat aktivasi (bukan member_id yang publik)
  user_at_issue TEXT,                       -- akun saat kode terbit; berubah → kode batal
  expires_at TIMESTAMPTZ NOT NULL,
  attempts   INTEGER     NOT NULL DEFAULT 0,
  created_by TEXT        NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
