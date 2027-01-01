-- Salinan laporan tahunan final yang dikirim ke IKPM Pusat (ADR-0017). Aman diulang. Jalankan SEBELUM kode baru.
CREATE TABLE IF NOT EXISTS public.report_submissions (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id     uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  year          integer NOT NULL,
  period_start  date NOT NULL,
  period_end    date NOT NULL,
  html          text NOT NULL,
  paper         text NOT NULL,
  filename      text NOT NULL,
  signers       jsonb NOT NULL,
  sent_by       text NOT NULL,
  sent_at       timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, year)
);
