-- Notifikasi dashboard antar-organisasi (docs/rencana-notifikasi-dashboard.md). Aman diulang. Jalankan SEBELUM kode baru.
CREATE TABLE IF NOT EXISTS public.notices (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  sender_tenant_id uuid REFERENCES public.tenants(id) ON DELETE CASCADE,
  sender_name      text NOT NULL,
  audience         text NOT NULL CHECK (audience IN ('all','types','tenants')),
  targets          jsonb NOT NULL DEFAULT '[]'::jsonb,
  title            text NOT NULL,
  body             text NOT NULL DEFAULT '',
  link             text,
  module           text,
  important        boolean NOT NULL DEFAULT false,
  expires_on       date,
  source           text UNIQUE,
  created_at       timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS notices_created_idx ON public.notices (created_at DESC);

CREATE TABLE IF NOT EXISTS public.notice_reads (
  notice_id uuid NOT NULL REFERENCES public.notices(id) ON DELETE CASCADE,
  user_id   text NOT NULL,
  read_at   timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (notice_id, user_id)
);
