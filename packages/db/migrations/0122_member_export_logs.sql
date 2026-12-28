-- Jejak export data anggota + persetujuan tanggung jawab (docs/rencana-modul-keanggotaan.md tahap 4)
CREATE TABLE IF NOT EXISTS public.member_export_logs (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  -- Sengaja tanpa FK: bukti persetujuan tetap ada walau tenant dihapus
  tenant_id         uuid NOT NULL,
  tenant_slug       text NOT NULL,
  exported_by       text NOT NULL,
  exporter_email    text,
  columns           jsonb NOT NULL,
  row_count         integer NOT NULL,
  agreement_version text NOT NULL,
  ip                text,
  created_at        timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS member_export_logs_tenant_idx ON public.member_export_logs (tenant_id, created_at DESC);
