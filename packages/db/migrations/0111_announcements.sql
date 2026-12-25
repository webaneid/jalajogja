-- Pengumuman + status baca, untuk SEMUA tenant (docs/rencana-pengumuman.md). Idempotent. WAJIB sebelum build.
-- Jalankan: docker compose exec -T postgres psql -U jalakarta -d jalakarta -v ON_ERROR_STOP=1 < packages/db/migrations/0111_announcements.sql
DO $$
DECLARE
  r RECORD;
  t TEXT;
BEGIN
  FOR r IN SELECT slug FROM public.tenants LOOP
    t := 'tenant_' || r.slug;
    IF to_regclass(format('%I.media', t)) IS NULL OR to_regclass(format('%I.users', t)) IS NULL THEN
      RAISE NOTICE 'LEWATI % : tabel dasar belum lengkap', t;
      CONTINUE;
    END IF;

    EXECUTE format($f$
      CREATE TABLE IF NOT EXISTS %1$I.announcements (
        id           UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
        slug         TEXT        NOT NULL UNIQUE,
        title        TEXT        NOT NULL,
        excerpt      TEXT,
        content      TEXT,
        cover_id     UUID        REFERENCES %1$I.media(id) ON DELETE SET NULL,
        status       TEXT        NOT NULL DEFAULT 'draft'   CHECK (status IN ('draft','published','archived')),
        audience     TEXT        NOT NULL DEFAULT 'members' CHECK (audience IN ('public','members')),
        urgency      TEXT        NOT NULL DEFAULT 'normal'  CHECK (urgency IN ('normal','urgent')),
        expires_at   TIMESTAMPTZ,
        published_at TIMESTAMPTZ,
        author_id    UUID        REFERENCES %1$I.users(id) ON DELETE SET NULL,
        source       TEXT,
        source_id    TEXT,
        link_url     TEXT,
        created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    $f$, t);
    EXECUTE format('CREATE UNIQUE INDEX IF NOT EXISTS announcements_source_idx ON %I.announcements (source, source_id) WHERE source IS NOT NULL', t);
    EXECUTE format($f$
      CREATE TABLE IF NOT EXISTS %1$I.announcement_reads (
        announcement_id UUID        NOT NULL REFERENCES %1$I.announcements(id) ON DELETE CASCADE,
        user_id         TEXT        NOT NULL,
        read_at         TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        PRIMARY KEY (announcement_id, user_id)
      )
    $f$, t);
  END LOOP;
END $$;
