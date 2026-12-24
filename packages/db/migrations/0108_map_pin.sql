-- Pin lokasi usaha & pesantren (docs/rencana-peta.md § 7). Idempotent. WAJIB sebelum build.
BEGIN;
ALTER TABLE public.addresses ADD COLUMN IF NOT EXISTS latitude double precision;
ALTER TABLE public.addresses ADD COLUMN IF NOT EXISTS longitude double precision;
ALTER TABLE public.addresses DROP CONSTRAINT IF EXISTS addresses_coordinates_check;
ALTER TABLE public.addresses ADD CONSTRAINT addresses_coordinates_check CHECK (
  (latitude IS NULL AND longitude IS NULL)
  OR (latitude IS NOT NULL AND longitude IS NOT NULL
      AND latitude BETWEEN -90 AND 90 AND longitude BETWEEN -180 AND 180)
);
ALTER TABLE public.member_businesses ADD COLUMN IF NOT EXISTS show_map boolean NOT NULL DEFAULT false;
ALTER TABLE public.member_owned_pesantren ADD COLUMN IF NOT EXISTS show_map boolean NOT NULL DEFAULT false;
COMMIT;
