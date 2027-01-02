import { sql } from "drizzle-orm";
import type { PublicDb } from "../client";

function validateSlug(slug: string): boolean {
  if (slug.length < 3 || slug.length > 20) return false;
  if (!/^[a-z0-9-]+$/.test(slug)) return false;
  if (slug.startsWith("-") || slug.endsWith("-")) return false;
  return true;
}

// Buat seluruh schema + tabel untuk tenant baru — atomik dalam satu transaksi
// Catatan: tabel members TIDAK ada di sini — data anggota terpusat di public.members
export async function createTenantSchemaInDb(
  db: PublicDb,
  slug: string,
  orgName?: string  // nama organisasi dari form registrasi → seed ke settings.site_name
): Promise<void> {
  if (!validateSlug(slug)) {
    throw new Error(`Slug tidak valid: "${slug}".`);
  }

  const s = `tenant_${slug}`;

  await db.transaction(async (tx) => {

    // ── 1. Schema ──────────────────────────────────────────────────────────
    await tx.execute(sql.raw(`CREATE SCHEMA IF NOT EXISTS "${s}"`));

    // ── 2. Custom Roles (harus sebelum users — users FK ke custom_roles) ─────
    await tx.execute(sql.raw(`
      CREATE TABLE IF NOT EXISTS "${s}".custom_roles (
        id          UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
        name        TEXT        NOT NULL,
        description TEXT,
        permissions JSONB       NOT NULL DEFAULT '{}',
        is_system   BOOLEAN     NOT NULL DEFAULT false,
        created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `));

    // ── 3. Users (akses dashboard — bukan semua anggota, hanya pengurus) ────
    // member_id → public.members: link ke identitas anggota (nullable — owner awal boleh null)
    // custom_role_id → custom_roles: diisi jika role = 'custom'
    await tx.execute(sql.raw(`
      CREATE TABLE IF NOT EXISTS "${s}".users (
        id                  UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
        better_auth_user_id TEXT        NOT NULL UNIQUE,
        role                TEXT        NOT NULL DEFAULT 'ketua'
                                        CHECK (role IN ('owner','ketua','sekretaris','bendahara','custom','divisi','nonaktif')),
        custom_role_id      UUID        REFERENCES "${s}".custom_roles(id) ON DELETE SET NULL,
        member_id           UUID        REFERENCES public.members(id) ON DELETE SET NULL,
        created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        CONSTRAINT fk_users_auth_user
          FOREIGN KEY (better_auth_user_id)
          REFERENCES public."user"(id) ON DELETE CASCADE,
        CONSTRAINT users_custom_role_check CHECK (
          (role IN ('owner','ketua','sekretaris','bendahara','divisi','nonaktif') AND custom_role_id IS NULL)
          OR (role = 'custom' AND custom_role_id IS NOT NULL)
        )
      )
    `));

    // ── 3. Post Categories ─────────────────────────────────────────────────
    await tx.execute(sql.raw(`
      CREATE TABLE IF NOT EXISTS "${s}".post_categories (
        id         UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
        slug       TEXT        NOT NULL UNIQUE,
        name       TEXT        NOT NULL,
        parent_id  UUID        REFERENCES "${s}".post_categories(id) ON DELETE SET NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        meta_title TEXT,
        meta_desc  TEXT
      )
    `));

    // ── 4. Post Tags ───────────────────────────────────────────────────────
    await tx.execute(sql.raw(`
      CREATE TABLE IF NOT EXISTS "${s}".post_tags (
        id         UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
        slug       TEXT        NOT NULL UNIQUE,
        name       TEXT        NOT NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        meta_title TEXT,
        meta_desc  TEXT
      )
    `));

    // ── 5. Media ───────────────────────────────────────────────────────────
    // Dipindah ke sini (sebelum pages/posts) agar cover_id + og_image_id bisa FK ke media
    await tx.execute(sql.raw(`
      CREATE TABLE IF NOT EXISTS "${s}".media (
        id            UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
        filename      TEXT        NOT NULL,
        original_name TEXT        NOT NULL,
        mime_type     TEXT        NOT NULL,
        size          INTEGER     NOT NULL,
        -- Path di MinIO: /{module}/{year}/{month}/{filename}
        -- Bucket per tenant: tenant-{slug}
        -- Selalu berisi path large (atau as-is untuk bypass)
        path          TEXT        NOT NULL,
        alt_text      TEXT,
        title         TEXT,
        caption       TEXT,
        description   TEXT,
        -- Modul asal upload: website/members/letters/shop/general/akun
        module        TEXT        NOT NULL DEFAULT 'general'
                                  CHECK (module IN ('website','members','letters','shop','general','akun')),
        -- false = file ter-upload tapi belum dipakai di konten (orphan candidate)
        is_used       BOOLEAN     NOT NULL DEFAULT false,
        uploaded_by   UUID        REFERENCES "${s}".users(id) ON DELETE SET NULL,
        -- UUID string ke public.members.id (bukan FK — cross-schema ref tidak bisa FK di factory pattern)
        -- NULL = file admin; terisi = file anggota front-end (module='akun')
        member_id     TEXT,
        created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        -- Variant sistem: path MinIO per variant (bukan URL)
        variants              JSONB,
        processing_status     TEXT        NOT NULL DEFAULT 'done'
                                          CHECK (processing_status IN ('pending','processing','done','failed','bypass')),
        original_mime         TEXT,
        original_expires_at   TIMESTAMPTZ,
        crop_data             JSONB,
        -- Traceability import WordPress (docs/arsitektur-import-export-post-wordpress.md § 14.1)
        -- nullable, tanpa FK (cross-schema ke public.content_import_batches)
        import_batch_id       UUID
      )
    `));

    // ── 6. Pages ───────────────────────────────────────────────────────────
    await tx.execute(sql.raw(`
      CREATE TABLE IF NOT EXISTS "${s}".pages (
        id           UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
        slug         TEXT        NOT NULL UNIQUE,
        title        TEXT        NOT NULL,
        content      TEXT,
        -- Cover gambar
        cover_id         UUID        REFERENCES "${s}".media(id) ON DELETE SET NULL,
        -- SEO dasar
        meta_title       TEXT,
        meta_desc        TEXT,
        -- Open Graph
        og_title         TEXT,
        og_description   TEXT,
        og_image_id      UUID        REFERENCES "${s}".media(id) ON DELETE SET NULL,
        -- Social / Advanced
        twitter_card     TEXT        DEFAULT 'summary'
                                     CHECK (twitter_card IN ('summary','summary_large_image')),
        focus_keyword    TEXT,
        canonical_url    TEXT,
        robots           TEXT        NOT NULL DEFAULT 'index,follow'
                                     CHECK (robots IN ('index,follow','noindex','noindex,nofollow')),
        schema_type      TEXT        NOT NULL DEFAULT 'WebPage'
                                     CHECK (schema_type IN ('WebPage','AboutPage','ContactPage','FAQPage')),
        structured_data  JSONB,
        template     TEXT        NOT NULL DEFAULT 'default'
                                 CHECK (template IN ('default','landing','contact','about','linktree','terms','privacy')),
        status       TEXT        NOT NULL DEFAULT 'draft'
                                 CHECK (status IN ('draft','published','archived')),
        "order"      INTEGER     NOT NULL DEFAULT 0,
        author_id    UUID        REFERENCES "${s}".users(id) ON DELETE SET NULL,
        view_count   INTEGER     NOT NULL DEFAULT 0,
        published_at TIMESTAMPTZ,
        created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        -- Traceability import WordPress (docs/arsitektur-import-export-post-wordpress.md § 14.1)
        -- nullable, tanpa FK (cross-schema ke public.content_import_batches)
        import_batch_id UUID
      )
    `));

    // ── 7b. Contact Submissions ────────────────────────────────────────────
    await tx.execute(sql.raw(`
      CREATE TABLE IF NOT EXISTS "${s}".contact_submissions (
        id         UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
        page_id    UUID        NOT NULL REFERENCES "${s}".pages(id) ON DELETE CASCADE,
        name       TEXT        NOT NULL,
        email      TEXT,
        phone      TEXT,
        message    TEXT        NOT NULL,
        is_read    BOOLEAN     NOT NULL DEFAULT false,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `));

    // ── 7c. Legacy URL Redirects — redirect 301 dari URL WordPress lama ke URL Jalakarta baru,
    // docs/arsitektur-import-export-post-wordpress.md § 5.5. post_id longgar, tanpa FK.
    await tx.execute(sql.raw(`
      CREATE TABLE IF NOT EXISTS "${s}".legacy_url_redirects (
        id          UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
        old_path    TEXT        NOT NULL UNIQUE,
        redirect_to TEXT        NOT NULL,
        post_id     UUID,
        created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `));

    // ── 6b. Post Authors — profil penulis/editor byline, terpisah dari author_id
    // (pemilik draft internal). Bisa tertaut public.members (member_id, tanpa FK constraint —
    // cross-schema) atau berdiri sendiri sebagai profil tamu. docs/arsitektur-penulis-post.md
    await tx.execute(sql.raw(`
      CREATE TABLE IF NOT EXISTS "${s}".post_authors (
        id          UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
        member_id   UUID,
        name        TEXT        NOT NULL,
        bio         TEXT,
        avatar_url  TEXT,
        created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `));

    // ── Kegiatan & rapat untuk Laporan Tahunan (migration 0120) ────────────
    await tx.execute(sql.raw(`
      CREATE TABLE IF NOT EXISTS "${s}".activities (
        id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        kind         text NOT NULL DEFAULT 'kegiatan' CHECK (kind IN ('kegiatan','rapat')),
        program      smallint CHECK (program BETWEEN 1 AND 5),
        title        text NOT NULL,
        start_date   date NOT NULL,
        end_date     date,
        location     text,
        audience     text,
        participants integer,
        result       text,
        story        text,
        detail       jsonb NOT NULL DEFAULT '{}'::jsonb,
        photo_ids    jsonb NOT NULL DEFAULT '[]'::jsonb,
        doc_url      text,
        created_by   uuid REFERENCES "${s}".users(id) ON DELETE SET NULL,
        created_at   timestamptz NOT NULL DEFAULT now(),
        updated_at   timestamptz NOT NULL DEFAULT now(),
        CHECK (kind = 'rapat' OR program IS NOT NULL)
      )
    `));
    await tx.execute(sql.raw(`CREATE INDEX IF NOT EXISTS activities_date_idx ON "${s}".activities (start_date)`));

    await tx.execute(sql.raw(`
      CREATE TABLE IF NOT EXISTS "${s}".annual_reports (
        id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        year         integer NOT NULL UNIQUE,
        period_start date NOT NULL,
        period_end   date NOT NULL,
        content      jsonb NOT NULL DEFAULT '{}'::jsonb,
        created_by   uuid REFERENCES "${s}".users(id) ON DELETE SET NULL,
        created_at   timestamptz NOT NULL DEFAULT now(),
        updated_at   timestamptz NOT NULL DEFAULT now(),
        CHECK (period_end >= period_start)
      )
    `));

    // ── Pengumuman (migration 0111) ────────────────────────────────────────
    await tx.execute(sql.raw(`
      CREATE TABLE IF NOT EXISTS "${s}".announcements (
        id           UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
        slug         TEXT        NOT NULL UNIQUE,
        title        TEXT        NOT NULL,
        excerpt      TEXT,
        content      TEXT,
        cover_id     UUID        REFERENCES "${s}".media(id) ON DELETE SET NULL,
        status       TEXT        NOT NULL DEFAULT 'draft'   CHECK (status IN ('draft','published','archived')),
        audience     TEXT        NOT NULL DEFAULT 'members' CHECK (audience IN ('public','members')),
        urgency      TEXT        NOT NULL DEFAULT 'normal'  CHECK (urgency IN ('normal','urgent')),
        expires_at   TIMESTAMPTZ,
        published_at TIMESTAMPTZ,
        author_id    UUID        REFERENCES "${s}".users(id) ON DELETE SET NULL,
        source       TEXT,
        source_id    TEXT,
        link_url     TEXT,
        created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `));
    await tx.execute(sql.raw(`CREATE UNIQUE INDEX IF NOT EXISTS announcements_source_idx ON "${s}".announcements (source, source_id) WHERE source IS NOT NULL`));
    await tx.execute(sql.raw(`
      CREATE TABLE IF NOT EXISTS "${s}".announcement_reads (
        announcement_id UUID        NOT NULL REFERENCES "${s}".announcements(id) ON DELETE CASCADE,
        user_id         TEXT        NOT NULL,
        read_at         TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        PRIMARY KEY (announcement_id, user_id)
      )
    `));

    // ── 7. Posts ───────────────────────────────────────────────────────────
    await tx.execute(sql.raw(`
      CREATE TABLE IF NOT EXISTS "${s}".posts (
        id           UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
        slug         TEXT        NOT NULL UNIQUE,
        title        TEXT        NOT NULL,
        excerpt      TEXT,
        content      TEXT,
        -- Cover gambar (gantikan cover_url TEXT)
        cover_id         UUID        REFERENCES "${s}".media(id) ON DELETE SET NULL,
        -- SEO dasar
        meta_title       TEXT,
        meta_desc        TEXT,
        -- Open Graph
        og_title         TEXT,
        og_description   TEXT,
        og_image_id      UUID        REFERENCES "${s}".media(id) ON DELETE SET NULL,
        -- Social / Advanced
        twitter_card     TEXT        DEFAULT 'summary_large_image'
                                     CHECK (twitter_card IN ('summary','summary_large_image')),
        focus_keyword    TEXT,
        canonical_url    TEXT,
        robots           TEXT        NOT NULL DEFAULT 'index,follow'
                                     CHECK (robots IN ('index,follow','noindex','noindex,nofollow')),
        schema_type      TEXT        NOT NULL DEFAULT 'Article'
                                     CHECK (schema_type IN ('Article','NewsArticle','BlogPosting')),
        structured_data  JSONB,
        is_featured  BOOLEAN     NOT NULL DEFAULT false,
        status       TEXT        NOT NULL DEFAULT 'draft'
                                 CHECK (status IN ('draft','published','archived')),
        author_id    UUID        REFERENCES "${s}".users(id) ON DELETE SET NULL,
        -- Byline publik — NULL berarti fallback ke resolusi author_id lama (docs/arsitektur-penulis-post.md § 3)
        display_author_id UUID   REFERENCES "${s}".post_authors(id) ON DELETE SET NULL,
        editor_id          UUID  REFERENCES "${s}".post_authors(id) ON DELETE SET NULL,
        category_id  UUID        REFERENCES "${s}".post_categories(id) ON DELETE SET NULL,
        view_count   INTEGER     NOT NULL DEFAULT 0,
        published_at TIMESTAMPTZ,
        created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        -- Traceability import WordPress (docs/arsitektur-import-export-post-wordpress.md § 14.1)
        -- nullable, tanpa FK (cross-schema ke public.content_import_batches)
        import_batch_id UUID
      )
    `));

    // ── 8. Post Tag Pivot ──────────────────────────────────────────────────
    await tx.execute(sql.raw(`
      CREATE TABLE IF NOT EXISTS "${s}".post_tag_pivot (
        post_id UUID NOT NULL REFERENCES "${s}".posts(id) ON DELETE CASCADE,
        tag_id  UUID NOT NULL REFERENCES "${s}".post_tags(id) ON DELETE CASCADE,
        PRIMARY KEY (post_id, tag_id)
      )
    `));

    // ── 9a. Letter Types ───────────────────────────────────────────────────
    await tx.execute(sql.raw(`
      CREATE TABLE IF NOT EXISTS "${s}".letter_types (
        id               UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
        name             TEXT        NOT NULL,
        code             TEXT,
        default_category TEXT        NOT NULL DEFAULT 'UMUM',
        is_active        BOOLEAN     NOT NULL DEFAULT true,
        sort_order       INTEGER     NOT NULL DEFAULT 0,
        -- Identitas surat
        identitas_layout TEXT        NOT NULL DEFAULT 'layout1'
                                     CHECK (identitas_layout IN ('layout1','layout2','layout3')),
        show_lampiran    BOOLEAN     NOT NULL DEFAULT true,
        -- NULL = ikut global default dari settings.letter_date_format
        date_format      TEXT        CHECK (date_format IN ('masehi','masehi_hijri')),
        created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `));

    // ── 9b. Letter Contacts ────────────────────────────────────────────────
    await tx.execute(sql.raw(`
      CREATE TABLE IF NOT EXISTS "${s}".letter_contacts (
        id             UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
        name           TEXT        NOT NULL,
        title          TEXT,
        organization   TEXT,
        address_detail TEXT,
        province_id    INTEGER,
        regency_id     INTEGER,
        district_id    INTEGER,
        village_id     INTEGER,
        email          TEXT,
        phone          TEXT,
        member_id      UUID        REFERENCES public.members(id) ON DELETE SET NULL,
        created_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at     TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `));

    // ── 9c. Letter Templates ───────────────────────────────────────────────
    await tx.execute(sql.raw(`
      CREATE TABLE IF NOT EXISTS "${s}".letter_templates (
        id        UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
        name      TEXT        NOT NULL,
        type      TEXT        NOT NULL DEFAULT 'outgoing'
                              CHECK (type IN ('incoming','outgoing','internal')),
        subject   TEXT,
        body      TEXT,
        is_active BOOLEAN     NOT NULL DEFAULT true,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `));

    // ── Periode kepengurusan (sebelum divisions & officers — keduanya FK ke sini) ──
    await tx.execute(sql.raw(`
      CREATE TABLE IF NOT EXISTS "${s}".officer_terms (
        id         UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
        name       TEXT        NOT NULL,
        start_date DATE        NOT NULL,
        end_date   DATE,
        status     TEXT        NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','active','closed')),
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `));
    await tx.execute(sql.raw(`CREATE UNIQUE INDEX IF NOT EXISTS officer_terms_one_active ON "${s}".officer_terms (status) WHERE status = 'active'`));

    await tx.execute(sql.raw(`
      CREATE TABLE IF NOT EXISTS "${s}".officer_staff (
        id                UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
        term_id           UUID        NOT NULL REFERENCES "${s}".officer_terms(id) ON DELETE CASCADE,
        auth_user_id      TEXT        REFERENCES public."user"(id) ON DELETE SET NULL,
        member_id         UUID        REFERENCES public.members(id) ON DELETE SET NULL,
        name              TEXT        NOT NULL,
        email             TEXT        NOT NULL,
        phone             TEXT,
        position          TEXT        NOT NULL,
        is_active         BOOLEAN     NOT NULL DEFAULT TRUE,
        access_role       TEXT        NOT NULL CHECK (access_role IN ('ketua','sekretaris','bendahara','custom')),
        custom_role_id    UUID        REFERENCES "${s}".custom_roles(id) ON DELETE SET NULL,
        invite_token      TEXT        UNIQUE,
        invite_expires_at TIMESTAMPTZ,
        created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        UNIQUE (term_id, email)
      )
    `));

    await tx.execute(sql.raw(`
      CREATE TABLE IF NOT EXISTS "${s}".officer_history (
        id         UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
        term_id    UUID        NOT NULL REFERENCES "${s}".officer_terms(id) ON DELETE CASCADE,
        name       TEXT        NOT NULL,
        position   TEXT        NOT NULL,
        photo_url  TEXT,
        sort_order INTEGER     NOT NULL DEFAULT 0,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `));
    await tx.execute(sql.raw(`CREATE INDEX IF NOT EXISTS officer_history_term_idx ON "${s}".officer_history (term_id)`));

    // ── 11. Divisions ──────────────────────────────────────────────────────────
    await tx.execute(sql.raw(`
      CREATE TABLE IF NOT EXISTS "${s}".divisions (
        id          UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
        name        TEXT        NOT NULL,
        code        TEXT,
        description TEXT,
        permissions JSONB,
        parent_id   UUID        REFERENCES "${s}".divisions(id) ON DELETE SET NULL,
        term_id     UUID        REFERENCES "${s}".officer_terms(id) ON DELETE RESTRICT,
        sort_order  INTEGER     NOT NULL DEFAULT 0,
        is_active   BOOLEAN     NOT NULL DEFAULT true,
        created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `));

    // ── 12. Officers ───────────────────────────────────────────────────────────
    await tx.execute(sql.raw(`
      CREATE TABLE IF NOT EXISTS "${s}".officers (
        id           UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
        member_id    UUID        NOT NULL REFERENCES public.members(id) ON DELETE RESTRICT,
        division_id  UUID        REFERENCES "${s}".divisions(id) ON DELETE SET NULL,
        position     TEXT        NOT NULL,
        period_start DATE        NOT NULL,
        period_end   DATE,
        is_active    BOOLEAN     NOT NULL DEFAULT true,
        can_sign     BOOLEAN     NOT NULL DEFAULT false,
        sort_order   INTEGER     NOT NULL DEFAULT 0,
        user_id      UUID        REFERENCES "${s}".users(id) ON DELETE SET NULL,
        term_id      UUID        REFERENCES "${s}".officer_terms(id) ON DELETE RESTRICT,
        access_role  TEXT        CHECK (access_role IN ('ketua','sekretaris','bendahara','custom','divisi')),
        custom_role_id UUID      REFERENCES "${s}".custom_roles(id) ON DELETE SET NULL,
        created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `));

    // ── Program Kerja (migration 0128) ─────────────────────────────────────
    await tx.execute(sql.raw(`
      CREATE TABLE IF NOT EXISTS "${s}".work_programs (
      id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      term_id        uuid NOT NULL REFERENCES "${s}".officer_terms(id) ON DELETE RESTRICT,
      division_id    uuid REFERENCES "${s}".divisions(id) ON DELETE RESTRICT,
      program        smallint NOT NULL CHECK (program BETWEEN 1 AND 5),
      year           integer,
      title          text NOT NULL,
      priority       text NOT NULL DEFAULT 'sedang' CHECK (priority IN ('tinggi','sedang','rendah')),
      background     text,
      objective      text NOT NULL,
      audience       text NOT NULL,
      target         text NOT NULL,
      steps          text,
      start_month    text NOT NULL CHECK (start_month ~ '^\\d{4}-(0[1-9]|1[0-2])$'),
      end_month      text NOT NULL CHECK (end_month ~ '^\\d{4}-(0[1-9]|1[0-2])$'),
      time_note      text,
      frequency      integer NOT NULL DEFAULT 1 CHECK (frequency BETWEEN 1 AND 500),
      location       text,
      pic_officer_id uuid REFERENCES "${s}".officers(id) ON DELETE SET NULL,
      pic_text       text,
      budget         jsonb NOT NULL DEFAULT '{}'::jsonb,
      risks          text,
      notes          text,
      status         text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','submitted','approved')),
      created_by     uuid REFERENCES "${s}".users(id) ON DELETE SET NULL,
      created_at     timestamptz NOT NULL DEFAULT now(),
      updated_at     timestamptz NOT NULL DEFAULT now(),
      CHECK (end_month >= start_month)
    )
    `));
    await tx.execute(sql.raw(`CREATE INDEX IF NOT EXISTS work_programs_term_idx ON "${s}".work_programs (term_id, division_id)`));

    // Pelaksanaan program (migration 0130) — activities dibuat lebih awal, kolomnya menyusul di sini
    await tx.execute(sql.raw(`
      ALTER TABLE "${s}".activities
        ADD COLUMN IF NOT EXISTS work_program_id uuid REFERENCES "${s}".work_programs(id) ON DELETE RESTRICT,
        ADD COLUMN IF NOT EXISTS outcome        text CHECK (outcome IN ('tercapai','sebagian','tidak')),
        ADD COLUMN IF NOT EXISTS obstacles      text,
        ADD COLUMN IF NOT EXISTS budget_actual  jsonb NOT NULL DEFAULT '{}'::jsonb,
        ADD COLUMN IF NOT EXISTS post_ids       jsonb NOT NULL DEFAULT '[]'::jsonb,
        ADD COLUMN IF NOT EXISTS attachments    jsonb NOT NULL DEFAULT '[]'::jsonb,
        ADD COLUMN IF NOT EXISTS verified_at    timestamptz,
        ADD COLUMN IF NOT EXISTS verified_name  text
    `));
    await tx.execute(sql.raw(`CREATE INDEX IF NOT EXISTS activities_work_program_idx ON "${s}".activities (work_program_id)`));

    // Notulensi (migration 0133) — butuh officers, users, dan activities
    await tx.execute(sql.raw(`
      CREATE TABLE IF NOT EXISTS "${s}".meeting_minutes (
        id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        title             text NOT NULL,
        meeting_type      text NOT NULL,
        meeting_date      date NOT NULL,
        start_time        text,
        end_time          text,
        location          text,
        audience          text,
        leader_officer_id uuid REFERENCES "${s}".officers(id) ON DELETE SET NULL,
        leader_name       text NOT NULL,
        leader_position   text NOT NULL,
        notulis_user_id   uuid REFERENCES "${s}".users(id) ON DELETE SET NULL,
        notulis_name      text NOT NULL,
        attendees         jsonb NOT NULL DEFAULT '[]'::jsonb,
        agendas           jsonb NOT NULL DEFAULT '[]'::jsonb,
        next_meeting      text,
        story             text,
        photo_ids         jsonb NOT NULL DEFAULT '[]'::jsonb,
        doc_url           text,
        created_at        timestamptz NOT NULL DEFAULT now(),
        updated_at        timestamptz NOT NULL DEFAULT now()
      )
    `));
    await tx.execute(sql.raw(`ALTER TABLE "${s}".meeting_minutes ADD COLUMN IF NOT EXISTS share_token uuid UNIQUE`));
    await tx.execute(sql.raw(`CREATE INDEX IF NOT EXISTS meeting_minutes_date_idx ON "${s}".meeting_minutes (meeting_date)`));
    await tx.execute(sql.raw(`ALTER TABLE "${s}".activities ADD COLUMN IF NOT EXISTS minutes_id uuid REFERENCES "${s}".meeting_minutes(id) ON DELETE CASCADE`));
    await tx.execute(sql.raw(`CREATE UNIQUE INDEX IF NOT EXISTS activities_minutes_idx ON "${s}".activities (minutes_id)`));

    await tx.execute(sql.raw(`
    CREATE TABLE IF NOT EXISTS "${s}".minutes_signatures (
      id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      minutes_id        uuid NOT NULL REFERENCES "${s}".meeting_minutes(id) ON DELETE CASCADE,
      role              text NOT NULL CHECK (role IN ('leader','notulis')),
      token             uuid NOT NULL UNIQUE,
      token_expires_at  timestamptz NOT NULL,
      signed_at         timestamptz,
      verification_hash text UNIQUE,
      UNIQUE (minutes_id, role)
    )
    `));

    // Tanda tangan Laporan Tahunan (migration 0134)
    await tx.execute(sql.raw(`
    CREATE TABLE IF NOT EXISTS "${s}".report_finals (
      report_id     uuid PRIMARY KEY REFERENCES "${s}".annual_reports(id) ON DELETE CASCADE,
      html          text NOT NULL,
      paper         text NOT NULL,
      filename      text NOT NULL,
      summary       jsonb,
      finalized_by  uuid REFERENCES "${s}".users(id) ON DELETE SET NULL,
      finalized_at  timestamptz NOT NULL DEFAULT now()
    )
    `));
    await tx.execute(sql.raw(`
    CREATE TABLE IF NOT EXISTS "${s}".report_signatures (
      id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      report_id         uuid NOT NULL REFERENCES "${s}".report_finals(report_id) ON DELETE CASCADE,
      role              text NOT NULL CHECK (role IN ('ketua','sekretaris')),
      member_id         uuid NOT NULL,
      name              text NOT NULL,
      position          text NOT NULL,
      token             uuid NOT NULL UNIQUE,
      token_expires_at  timestamptz NOT NULL,
      signed_at         timestamptz,
      verification_hash text UNIQUE,
      drawing           text,
      UNIQUE (report_id, role)
    )
    `));

    // Evaluasi program (migration 0131)
    await tx.execute(sql.raw(`ALTER TABLE "${s}".work_programs ADD COLUMN IF NOT EXISTS state_override text CHECK (state_override IN ('ditunda','dibatalkan'))`));
    await tx.execute(sql.raw(`
      CREATE TABLE IF NOT EXISTS "${s}".work_program_evaluations (
        id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        program_id   uuid NOT NULL REFERENCES "${s}".work_programs(id) ON DELETE CASCADE,
        meeting_date date NOT NULL,
        note         text NOT NULL,
        follow_up    text,
        actor_id     uuid REFERENCES "${s}".users(id) ON DELETE SET NULL,
        actor_name   text NOT NULL,
        created_at   timestamptz NOT NULL DEFAULT now()
      )
    `));
    await tx.execute(sql.raw(`CREATE INDEX IF NOT EXISTS work_program_evaluations_program_idx ON "${s}".work_program_evaluations (program_id, meeting_date)`));

    await tx.execute(sql.raw(`
      CREATE TABLE IF NOT EXISTS "${s}".work_program_logs (
        id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        program_id uuid NOT NULL REFERENCES "${s}".work_programs(id) ON DELETE CASCADE,
        action     text NOT NULL CHECK (action IN ('submit','approve','return','reopen','postpone','cancel','resume')),
        note       text,
        actor_id   uuid REFERENCES "${s}".users(id) ON DELETE SET NULL,
        actor_name text NOT NULL,
        created_at timestamptz NOT NULL DEFAULT now()
      )
    `));
    await tx.execute(sql.raw(`CREATE INDEX IF NOT EXISTS work_program_logs_program_idx ON "${s}".work_program_logs (program_id, created_at)`));

    // ── 9. Letters ─────────────────────────────────────────────────────────
    await tx.execute(sql.raw(`
      CREATE TABLE IF NOT EXISTS "${s}".letters (
        id                  UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
        letter_number       TEXT,
        type                TEXT        NOT NULL
                                        CHECK (type IN ('incoming','outgoing','internal')),
        type_id             UUID        REFERENCES "${s}".letter_types(id) ON DELETE SET NULL,
        template_id         UUID        REFERENCES "${s}".letter_templates(id) ON DELETE SET NULL,
        subject             TEXT        NOT NULL,
        body                TEXT,
        merge_fields        JSONB       NOT NULL DEFAULT '{}',
        attachment_urls     JSONB       NOT NULL DEFAULT '[]',
        attachment_label    TEXT,
        sender              TEXT        NOT NULL,
        recipient           TEXT        NOT NULL,
        letter_date         DATE        NOT NULL,
        received_date       DATE,
        agenda_number       TEXT,
        status              TEXT        NOT NULL DEFAULT 'draft'
                                        CHECK (status IN ('draft','sent','received','archived')),
        paper_size          TEXT        NOT NULL DEFAULT 'A4'
                                        CHECK (paper_size IN ('A4','F4','Letter')),
        pdf_url             TEXT,
        pdf_generated_at    TIMESTAMPTZ,
        is_bulk             BOOLEAN     NOT NULL DEFAULT false,
        bulk_parent_id      UUID        REFERENCES "${s}".letters(id) ON DELETE CASCADE,
        issuer_officer_id   UUID        REFERENCES "${s}".officers(id) ON DELETE SET NULL,
        inter_tenant_to     TEXT,
        inter_tenant_status TEXT        CHECK (inter_tenant_status IN ('pending','delivered')),
        signature_layout    TEXT        NOT NULL DEFAULT 'double'
                                        CHECK (signature_layout IN (
                                          'single-center','single-left','single-right',
                                          'double','triple-row','triple-pyramid','double-with-witnesses'
                                        )),
        signature_show_date BOOLEAN     NOT NULL DEFAULT true,
        is_archive          BOOLEAN     NOT NULL DEFAULT false,
        contact_id          UUID        REFERENCES "${s}".letter_contacts(id) ON DELETE SET NULL,
        created_by          UUID        NOT NULL REFERENCES "${s}".users(id),
        created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `))

    // Nomor unik hanya surat keluar/nota — nomor surat masuk milik pengirim (boleh sama)
    await tx.execute(sql.raw(`CREATE UNIQUE INDEX IF NOT EXISTS letters_number_unique_v2 ON "${s}".letters (letter_number) WHERE type <> 'incoming' AND bulk_parent_id IS NULL`));

    await tx.execute(sql.raw(`
      CREATE TABLE IF NOT EXISTS "${s}".letter_consents (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      letter_id uuid NOT NULL UNIQUE REFERENCES "${s}".letters(id) ON DELETE CASCADE,
      token text NOT NULL UNIQUE,
      token_expires_at timestamptz NOT NULL,
      code_hash text,
      code_expires_at timestamptz,
      code_attempts integer NOT NULL DEFAULT 0,
      code_sent integer NOT NULL DEFAULT 0,
      code_window_at timestamptz,
      code_total integer NOT NULL DEFAULT 0,
      code_last_at timestamptz,
      answer text CHECK (answer IN ('yes','no')),
      data jsonb,
      statement jsonb,
      signature_png text,
      verification_hash text UNIQUE,
      answered_at timestamptz,
      created_at timestamptz NOT NULL DEFAULT now()
      )
    `));

    await tx.execute(sql.raw(`
      CREATE TABLE IF NOT EXISTS "${s}".letter_dispositions (
        id               UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
        letter_id        UUID        NOT NULL REFERENCES "${s}".letters(id) ON DELETE CASCADE,
        member_id        UUID        NOT NULL REFERENCES public.members(id) ON DELETE CASCADE,
        kind             TEXT        NOT NULL CHECK (kind IN ('tindak_lanjut','pemberitahuan')),
        instruction      TEXT,
        due_date         DATE,
        channel          TEXT        NOT NULL DEFAULT 'none' CHECK (channel IN ('none','whatsapp','email')),
        token            TEXT        NOT NULL UNIQUE,
        token_expires_at TIMESTAMPTZ NOT NULL,
        failed_attempts  INTEGER     NOT NULL DEFAULT 0,
        notified_at      TIMESTAMPTZ,
        done_at          TIMESTAMPTZ,
        done_note        TEXT,
        created_by       UUID        NOT NULL,
        created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        UNIQUE (letter_id, member_id)
      )
    `));

    // Tanpa FK ke letters: riwayat tetap ada setelah surat dihapus
    await tx.execute(sql.raw(`
      CREATE TABLE IF NOT EXISTS "${s}".letter_events (
        id         UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
        letter_id  UUID        NOT NULL,
        actor_name TEXT        NOT NULL,
        action     TEXT        NOT NULL,
        detail     TEXT,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `));
    await tx.execute(sql.raw(`CREATE INDEX IF NOT EXISTS idx_letter_events_letter ON "${s}".letter_events (letter_id, created_at)`));

    // ── 10. Letter Number Sequences ────────────────────────────────────────
    await tx.execute(sql.raw(`
      CREATE TABLE IF NOT EXISTS "${s}".letter_number_sequences (
        id          UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
        year        INTEGER     NOT NULL,
        type        TEXT        NOT NULL
                                CHECK (type IN ('incoming','outgoing','internal')),
        category    TEXT        NOT NULL DEFAULT 'UMUM',
        last_number INTEGER     NOT NULL DEFAULT 0,
        updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        UNIQUE (year, type, category)
      )
    `));

    // ── 13. Letter Signatures ──────────────────────────────────────────────────
    // Slot-based: slot bisa di-assign sebelum officer TTD.
    // signed_at + verification_hash nullable → null = sudah di-assign, belum TTD.
    // signing_token = UUID untuk URL publik /sign/{token}.
    await tx.execute(sql.raw(`
      CREATE TABLE IF NOT EXISTS "${s}".letter_signatures (
        id                UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
        letter_id         UUID        NOT NULL REFERENCES "${s}".letters(id) ON DELETE CASCADE,
        officer_id        UUID        NOT NULL REFERENCES "${s}".officers(id) ON DELETE RESTRICT,
        role              TEXT        NOT NULL DEFAULT 'signer'
                                      CHECK (role IN ('signer','approver','witness')),
        slot_order        INTEGER     NOT NULL DEFAULT 1,
        slot_section      TEXT        NOT NULL DEFAULT 'main'
                                      CHECK (slot_section IN ('main','witnesses')),
        signing_token              TEXT        UNIQUE,
        signing_token_expires_at   TIMESTAMPTZ,
        signed_at                  TIMESTAMPTZ,
        verification_hash TEXT        UNIQUE,
        ip_address        TEXT,
        created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `));

    // ── 14. Accounts (Chart of Accounts) ───────────────────────────────────
    await tx.execute(sql.raw(`
      CREATE TABLE IF NOT EXISTS "${s}".accounts (
        id         UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
        code       TEXT        NOT NULL UNIQUE,
        name       TEXT        NOT NULL,
        type       TEXT        NOT NULL
                               CHECK (type IN ('asset','liability','equity','income','expense')),
        parent_id  UUID        REFERENCES "${s}".accounts(id) ON DELETE SET NULL,
        is_active  BOOLEAN     NOT NULL DEFAULT TRUE,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `));

    // ── 12. Transactions ───────────────────────────────────────────────────
    await tx.execute(sql.raw(`
      CREATE TABLE IF NOT EXISTS "${s}".transactions (
        id               UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
        date             DATE        NOT NULL,
        description      TEXT        NOT NULL,
        reference_number TEXT        UNIQUE,
        created_by       UUID        NOT NULL REFERENCES "${s}".users(id),
        created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `));

    // ── 13. Transaction Entries (double-entry ledger) ──────────────────────
    await tx.execute(sql.raw(`
      CREATE TABLE IF NOT EXISTS "${s}".transaction_entries (
        id             UUID           PRIMARY KEY DEFAULT gen_random_uuid(),
        transaction_id UUID           NOT NULL REFERENCES "${s}".transactions(id) ON DELETE CASCADE,
        account_id     UUID           NOT NULL REFERENCES "${s}".accounts(id),
        type           TEXT           NOT NULL CHECK (type IN ('debit','credit')),
        amount         NUMERIC(15,2)  NOT NULL,
        note           TEXT
      )
    `));

    // ── 14. Budgets ────────────────────────────────────────────────────────
    await tx.execute(sql.raw(`
      CREATE TABLE IF NOT EXISTS "${s}".budgets (
        id           UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
        name         TEXT        NOT NULL,
        period_start DATE        NOT NULL,
        period_end   DATE        NOT NULL,
        is_active    BOOLEAN     NOT NULL DEFAULT FALSE,
        created_by   UUID        NOT NULL REFERENCES "${s}".users(id),
        created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `));

    // ── 15. Budget Items ───────────────────────────────────────────────────
    await tx.execute(sql.raw(`
      CREATE TABLE IF NOT EXISTS "${s}".budget_items (
        id         UUID           PRIMARY KEY DEFAULT gen_random_uuid(),
        budget_id  UUID           NOT NULL REFERENCES "${s}".budgets(id) ON DELETE CASCADE,
        account_id UUID           NOT NULL REFERENCES "${s}".accounts(id),
        amount     NUMERIC(15,2)  NOT NULL,
        note       TEXT,
        UNIQUE (budget_id, account_id)
      )
    `));

    // ── 16. Universal Payments (Uang Masuk) ───────────────────────────────
    // Menggantikan payment_confirmations + order_payments
    // Nomor format: 620-PAY-YYYYMM-NNNNN
    await tx.execute(sql.raw(`
      CREATE TABLE IF NOT EXISTS "${s}".payments (
        id                UUID           PRIMARY KEY DEFAULT gen_random_uuid(),
        number            TEXT           NOT NULL UNIQUE,
        source_type       TEXT           NOT NULL
                                         CHECK (source_type IN ('order','donation','invoice','event_registration','manual')),
        source_id         UUID,          -- nullable untuk source_type='manual'
        amount            NUMERIC(15,2)  NOT NULL,
        unique_code       SMALLINT       NOT NULL DEFAULT 0,
        method            TEXT           NOT NULL
                                         CHECK (method IN ('cash','transfer','qris','midtrans','xendit','ipaymu')),
        bank_account_ref  TEXT,
        qris_account_ref  TEXT,
        status            TEXT           NOT NULL DEFAULT 'pending'
                                         CHECK (status IN ('pending','submitted','paid','rejected','failed','cancelled','refunded')),
        gateway_ref       TEXT,
        -- Customer confirmation (submit bukti bayar)
        transfer_date     DATE,
        proof_url         TEXT,
        submitted_at      TIMESTAMPTZ,
        member_id         UUID           REFERENCES public.members(id) ON DELETE SET NULL,
        payer_name        TEXT,
        payer_phone       TEXT,
        payer_email       TEXT,
        payer_bank        TEXT,
        payer_note        TEXT,
        -- Admin verification
        confirmed_by      UUID           REFERENCES "${s}".users(id) ON DELETE SET NULL,
        confirmed_at      TIMESTAMPTZ,
        rejected_by       UUID           REFERENCES "${s}".users(id) ON DELETE SET NULL,
        rejected_at       TIMESTAMPTZ,
        rejection_note    TEXT,
        -- Jurnal (diisi setelah paid)
        transaction_id    UUID           REFERENCES "${s}".transactions(id) ON DELETE SET NULL,
        created_at        TIMESTAMPTZ    NOT NULL DEFAULT NOW(),
        updated_at        TIMESTAMPTZ    NOT NULL DEFAULT NOW()
      )
    `));

    // ── 17. Universal Disbursements (Uang Keluar) ──────────────────────────
    // 2-level approval: pengaju → bendahara (approver) → eksekusi
    // Nomor format: 620-DIS-YYYYMM-NNNNN
    await tx.execute(sql.raw(`
      CREATE TABLE IF NOT EXISTS "${s}".disbursements (
        id                UUID           PRIMARY KEY DEFAULT gen_random_uuid(),
        number            TEXT           NOT NULL UNIQUE,
        purpose_type      TEXT           NOT NULL
                                         CHECK (purpose_type IN ('refund','expense','grant','transfer','donation_payout','manual')),
        purpose_id        UUID,
        amount            NUMERIC(15,2)  NOT NULL,
        method            TEXT           NOT NULL DEFAULT 'transfer'
                                         CHECK (method IN ('cash','transfer')),
        recipient_name    TEXT           NOT NULL,
        recipient_bank    TEXT,
        recipient_account TEXT,
        note              TEXT,
        proof_url         TEXT,
        status            TEXT           NOT NULL DEFAULT 'draft'
                                         CHECK (status IN ('draft','approved','paid','cancelled')),
        requested_by      UUID           NOT NULL REFERENCES "${s}".users(id),
        approved_by       UUID           REFERENCES "${s}".users(id) ON DELETE SET NULL,
        approved_at       TIMESTAMPTZ,
        paid_at           TIMESTAMPTZ,
        transaction_id    UUID           REFERENCES "${s}".transactions(id) ON DELETE SET NULL,
        created_at        TIMESTAMPTZ    NOT NULL DEFAULT NOW(),
        updated_at        TIMESTAMPTZ    NOT NULL DEFAULT NOW()
      )
    `));

    // ── 18. Financial Sequences ────────────────────────────────────────────
    // Generate nomor 620-PAY/DIS/JNL/INV-YYYYMM-NNNNN secara atomic
    await tx.execute(sql.raw(`
      CREATE TABLE IF NOT EXISTS "${s}".financial_sequences (
        id          UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
        year        SMALLINT    NOT NULL,
        month       SMALLINT    NOT NULL,
        type        TEXT        NOT NULL
                                CHECK (type IN ('payment','disbursement','journal','invoice')),
        last_number INTEGER     NOT NULL DEFAULT 0,
        updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        UNIQUE (year, month, type)
      )
    `));

    // ── 19. Campaign Categories ────────────────────────────────────────────
    await tx.execute(sql.raw(`
      CREATE TABLE IF NOT EXISTS "${s}".campaign_categories (
        id         UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
        name       TEXT        NOT NULL,
        slug       TEXT        NOT NULL UNIQUE,
        sort_order INTEGER     NOT NULL DEFAULT 0,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        meta_title TEXT,
        meta_desc  TEXT
      )
    `));

    // ── 20. Campaigns ─────────────────────────────────────────────────────
    await tx.execute(sql.raw(`
      CREATE TABLE IF NOT EXISTS "${s}".campaigns (
        id               UUID          PRIMARY KEY DEFAULT gen_random_uuid(),
        slug             TEXT          NOT NULL UNIQUE,
        title            TEXT          NOT NULL,
        description      TEXT,
        category_id      UUID          REFERENCES "${s}".campaign_categories(id) ON DELETE SET NULL,
        campaign_type    TEXT          NOT NULL DEFAULT 'donasi'
                                       CHECK (campaign_type IN ('donasi','zakat','wakaf','qurban')),
        target_amount    NUMERIC(15,2),
        collected_amount NUMERIC(15,2) NOT NULL DEFAULT 0,
        cover_id         UUID          REFERENCES "${s}".media(id) ON DELETE SET NULL,
        status           TEXT          NOT NULL DEFAULT 'draft'
                                       CHECK (status IN ('draft','active','closed','archived')),
        starts_at        TIMESTAMPTZ,
        ends_at          TIMESTAMPTZ,
        show_donor_list  BOOLEAN       NOT NULL DEFAULT true,
        show_amount      BOOLEAN       NOT NULL DEFAULT true,
        default_amount   NUMERIC(15,2),
        meta_title       TEXT,
        meta_desc        TEXT,
        og_title         TEXT,
        og_description   TEXT,
        og_image_id      UUID          REFERENCES "${s}".media(id) ON DELETE SET NULL,
        twitter_card     TEXT          DEFAULT 'summary_large_image'
                                       CHECK (twitter_card IN ('summary','summary_large_image')),
        focus_keyword    TEXT,
        canonical_url    TEXT,
        robots           TEXT          NOT NULL DEFAULT 'index,follow'
                                       CHECK (robots IN ('index,follow','noindex','noindex,nofollow')),
        schema_type      TEXT          NOT NULL DEFAULT 'WebPage',
        structured_data  JSONB,
        gallery          JSONB,
        created_by       UUID          REFERENCES "${s}".officers(id) ON DELETE SET NULL,
        view_count       INTEGER       NOT NULL DEFAULT 0,
        created_at       TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
        updated_at       TIMESTAMPTZ   NOT NULL DEFAULT NOW()
      )
    `));

    // ── 21. Donations ──────────────────────────────────────────────────────
    // Amount + status + bukti bayar ada di payments (source_type='donation')
    await tx.execute(sql.raw(`
      CREATE TABLE IF NOT EXISTS "${s}".donations (
        id                  UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
        donation_number     TEXT        NOT NULL UNIQUE,
        campaign_id         UUID        REFERENCES "${s}".campaigns(id) ON DELETE SET NULL,
        donation_type       TEXT        NOT NULL DEFAULT 'donasi'
                                        CHECK (donation_type IN ('donasi','zakat','wakaf','qurban')),
        member_id           UUID        REFERENCES public.members(id) ON DELETE SET NULL,
        profile_id          UUID        REFERENCES public.profiles(id) ON DELETE SET NULL,
        donor_name          TEXT        NOT NULL,
        donor_phone         TEXT,
        donor_email         TEXT,
        donor_message       TEXT,
        is_anonymous        BOOLEAN     NOT NULL DEFAULT false,
        certificate_url     TEXT,
        certificate_sent_at TIMESTAMPTZ,
        created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `));

    // ── 22. Donation Sequences ─────────────────────────────────────────────
    await tx.execute(sql.raw(`
      CREATE TABLE IF NOT EXISTS "${s}".donation_sequences (
        id      UUID    PRIMARY KEY DEFAULT gen_random_uuid(),
        year    INTEGER NOT NULL,
        month   INTEGER NOT NULL,
        counter INTEGER NOT NULL DEFAULT 0,
        UNIQUE (year, month)
      )
    `));

    // ── 22b. Qurban Tables ────────────────────────────────────────────────
    await tx.execute(sql.raw(`
      CREATE TABLE IF NOT EXISTS "${s}".qurban_animals (
        id          UUID          PRIMARY KEY DEFAULT gen_random_uuid(),
        campaign_id UUID          NOT NULL REFERENCES "${s}".campaigns(id) ON DELETE CASCADE,
        animal_type TEXT          NOT NULL CHECK (animal_type IN ('domba','kambing','sapi')),
        price       NUMERIC(15,2) NOT NULL,
        stock       INTEGER       NOT NULL DEFAULT 0,
        booked      INTEGER       NOT NULL DEFAULT 0,
        split       INTEGER,
        is_active   BOOLEAN       NOT NULL DEFAULT true,
        created_at  TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
        updated_at  TIMESTAMPTZ   NOT NULL DEFAULT NOW()
      )
    `));

    await tx.execute(sql.raw(`
      CREATE TABLE IF NOT EXISTS "${s}".qurban_sapi_groups (
        id           UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
        animal_id    UUID        NOT NULL REFERENCES "${s}".qurban_animals(id) ON DELETE CASCADE,
        group_number INTEGER     NOT NULL,
        total_slots  INTEGER     NOT NULL,
        filled_slots INTEGER     NOT NULL DEFAULT 0,
        is_complete  BOOLEAN     NOT NULL DEFAULT false,
        created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `));

    await tx.execute(sql.raw(`
      CREATE TABLE IF NOT EXISTS "${s}".qurban_participants (
        id             UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
        donation_id    UUID        NOT NULL REFERENCES "${s}".donations(id) ON DELETE CASCADE,
        animal_id      UUID        NOT NULL REFERENCES "${s}".qurban_animals(id),
        sapi_group_id  UUID        REFERENCES "${s}".qurban_sapi_groups(id),
        slot_number    INTEGER,
        atas_nama      TEXT        NOT NULL,
        created_at     TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `));

    await tx.execute(sql.raw(`CREATE INDEX IF NOT EXISTS idx_qurban_animals_campaign ON "${s}".qurban_animals(campaign_id)`));
    await tx.execute(sql.raw(`CREATE INDEX IF NOT EXISTS idx_qurban_participants_donation ON "${s}".qurban_participants(donation_id)`));
    await tx.execute(sql.raw(`CREATE INDEX IF NOT EXISTS idx_qurban_participants_animal ON "${s}".qurban_participants(animal_id)`));

    // ── 23. Event Categories ──────────────────────────────────────────────
    await tx.execute(sql.raw(`
      CREATE TABLE IF NOT EXISTS "${s}".event_categories (
        id         UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
        name       TEXT        NOT NULL,
        slug       TEXT        NOT NULL UNIQUE,
        sort_order INTEGER     NOT NULL DEFAULT 0,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        meta_title TEXT,
        meta_desc  TEXT
      )
    `));

    // ── 24. Events ────────────────────────────────────────────────────────
    await tx.execute(sql.raw(`
      CREATE TABLE IF NOT EXISTS "${s}".events (
        id                      UUID          PRIMARY KEY DEFAULT gen_random_uuid(),
        slug                    TEXT          NOT NULL UNIQUE,
        title                   TEXT          NOT NULL,
        description             TEXT,
        category_id             UUID          REFERENCES "${s}".event_categories(id) ON DELETE SET NULL,
        event_type              TEXT          NOT NULL DEFAULT 'offline'
                                              CHECK (event_type IN ('offline','online','hybrid')),
        status                  TEXT          NOT NULL DEFAULT 'draft'
                                              CHECK (status IN ('draft','published','cancelled','completed')),
        starts_at               TIMESTAMPTZ,
        ends_at                 TIMESTAMPTZ,
        location                TEXT,
        location_detail         TEXT,
        maps_url                TEXT,
        online_link             TEXT,
        organizer_name          TEXT,
        max_capacity            INTEGER,
        show_attendee_list      BOOLEAN       NOT NULL DEFAULT false,
        show_ticket_count       BOOLEAN       NOT NULL DEFAULT true,
        require_approval        BOOLEAN       NOT NULL DEFAULT false,
        enable_custom_form      BOOLEAN       NOT NULL DEFAULT false,
        custom_form_fields      JSONB                  DEFAULT '[]',
        show_attendee_stats     BOOLEAN       NOT NULL DEFAULT false,
        attendee_stats_by       JSONB                  DEFAULT '[]',
        cover_id                UUID          REFERENCES "${s}".media(id) ON DELETE SET NULL,
        certificate_template_id UUID,
        meta_title              TEXT,
        meta_desc               TEXT,
        og_title                TEXT,
        og_description          TEXT,
        og_image_id             UUID          REFERENCES "${s}".media(id) ON DELETE SET NULL,
        twitter_card            TEXT          DEFAULT 'summary_large_image'
                                              CHECK (twitter_card IN ('summary','summary_large_image')),
        focus_keyword           TEXT,
        canonical_url           TEXT,
        robots                  TEXT          NOT NULL DEFAULT 'index,follow'
                                              CHECK (robots IN ('index,follow','noindex','noindex,nofollow')),
        schema_type             TEXT          NOT NULL DEFAULT 'Event',
        structured_data         JSONB,
        gallery                 JSONB,
        show_donation_prompt    BOOLEAN       NOT NULL DEFAULT false,
        linked_campaign_id      UUID,         -- FK → campaigns.id via ALTER (setelah campaigns dibuat)
        linked_product_id       UUID,         -- FK → products.id via ALTER (setelah products dibuat)
        created_by              UUID          REFERENCES "${s}".officers(id) ON DELETE SET NULL,
        view_count              INTEGER       NOT NULL DEFAULT 0,
        created_at              TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
        updated_at              TIMESTAMPTZ   NOT NULL DEFAULT NOW()
      )
    `));

    // ── 25. Event Tickets ─────────────────────────────────────────────────
    // Event dari program kerja (migration 0143)
    await tx.execute(sql.raw(`ALTER TABLE "${s}".events ADD COLUMN IF NOT EXISTS work_program_id uuid REFERENCES "${s}".work_programs(id) ON DELETE SET NULL`));

    await tx.execute(sql.raw(`
      CREATE TABLE IF NOT EXISTS "${s}".event_tickets (
        id             UUID          PRIMARY KEY DEFAULT gen_random_uuid(),
        event_id       UUID          NOT NULL REFERENCES "${s}".events(id) ON DELETE CASCADE,
        name           TEXT          NOT NULL,
        description    TEXT,
        price          NUMERIC(15,2) NOT NULL DEFAULT 0,
        quota          INTEGER,
        sort_order     INTEGER       NOT NULL DEFAULT 0,
        is_active      BOOLEAN       NOT NULL DEFAULT true,
        sale_starts_at      TIMESTAMPTZ,
        sale_ends_at        TIMESTAMPTZ,
        requires_membership   BOOLEAN     NOT NULL DEFAULT false,
        requires_registration BOOLEAN     NOT NULL DEFAULT false,
        created_at          TIMESTAMPTZ   NOT NULL DEFAULT NOW()
      )
    `));

    // ── 26. Event Registrations ───────────────────────────────────────────
    // Uang masuk via payments (source_type='event_registration', source_id=id)
    await tx.execute(sql.raw(`
      CREATE TABLE IF NOT EXISTS "${s}".event_registrations (
        id                  UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
        registration_number TEXT        NOT NULL UNIQUE,
        event_id            UUID        NOT NULL REFERENCES "${s}".events(id) ON DELETE CASCADE,
        ticket_id           UUID        NOT NULL REFERENCES "${s}".event_tickets(id),
        member_id           UUID        REFERENCES public.members(id) ON DELETE SET NULL,
        profile_id          UUID        REFERENCES public.profiles(id) ON DELETE SET NULL,
        attendee_name       TEXT        NOT NULL,
        attendee_phone      TEXT,
        attendee_email      TEXT,
        custom_fields       JSONB,
        status              TEXT        NOT NULL DEFAULT 'pending'
                                        CHECK (status IN ('pending','confirmed','cancelled','attended')),
        checkin_token       UUID        NOT NULL DEFAULT gen_random_uuid() UNIQUE,
        checked_in_at       TIMESTAMPTZ,
        checked_in_by       UUID        REFERENCES "${s}".users(id) ON DELETE SET NULL,
        certificate_url     TEXT,
        certificate_sent_at TIMESTAMPTZ,
        created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `));

    // ── 27. Event Registration Sequences ─────────────────────────────────
    await tx.execute(sql.raw(`
      CREATE TABLE IF NOT EXISTS "${s}".event_registration_sequences (
        id      UUID    PRIMARY KEY DEFAULT gen_random_uuid(),
        year    INTEGER NOT NULL,
        month   INTEGER NOT NULL,
        counter INTEGER NOT NULL DEFAULT 0,
        UNIQUE (year, month)
      )
    `));

    // ── 28. Document Categories ───────────────────────────────────────────
    await tx.execute(sql.raw(`
      CREATE TABLE IF NOT EXISTS "${s}".document_categories (
        id         UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
        name       TEXT        NOT NULL,
        slug       TEXT        NOT NULL UNIQUE,
        parent_id  UUID        REFERENCES "${s}".document_categories(id) ON DELETE SET NULL,
        sort_order INTEGER     NOT NULL DEFAULT 0,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        meta_title TEXT,
        meta_desc  TEXT
      )
    `));

    // ── 29. Documents ─────────────────────────────────────────────────────
    // current_version_id: plain UUID tanpa FK constraint (circular ref dengan document_versions)
    await tx.execute(sql.raw(`
      CREATE TABLE IF NOT EXISTS "${s}".documents (
        id                 UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
        title              TEXT        NOT NULL,
        description        TEXT,
        category_id        UUID        REFERENCES "${s}".document_categories(id) ON DELETE SET NULL,
        current_version_id UUID,
        visibility         TEXT        NOT NULL DEFAULT 'internal'
                                       CHECK (visibility IN ('internal','public')),
        tags               TEXT[]      NOT NULL DEFAULT '{}',
        created_by         UUID        REFERENCES "${s}".users(id) ON DELETE SET NULL,
        created_at         TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at         TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        meta_title         TEXT,
        meta_desc          TEXT,
        og_title           TEXT,
        og_description     TEXT,
        og_image_id        UUID        REFERENCES "${s}".media(id) ON DELETE SET NULL,
        twitter_card       TEXT        DEFAULT 'summary_large_image'
                                       CHECK (twitter_card IN ('summary','summary_large_image')),
        focus_keyword      TEXT,
        canonical_url      TEXT,
        robots             TEXT        NOT NULL DEFAULT 'index,follow'
                                       CHECK (robots IN ('index,follow','noindex','noindex,nofollow')),
        schema_type        TEXT        NOT NULL DEFAULT 'WebPage',
        structured_data    JSONB
      )
    `));

    // ── 30. Document Versions ─────────────────────────────────────────────
    await tx.execute(sql.raw(`
      CREATE TABLE IF NOT EXISTS "${s}".document_versions (
        id             UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
        document_id    UUID        NOT NULL REFERENCES "${s}".documents(id) ON DELETE CASCADE,
        version_number INTEGER     NOT NULL DEFAULT 1,
        file_id        UUID        REFERENCES "${s}".media(id) ON DELETE SET NULL,
        private_key    TEXT,
        file_name      TEXT        NOT NULL,
        file_size      INTEGER,
        mime_type      TEXT,
        notes          TEXT,
        uploaded_by    UUID        REFERENCES "${s}".users(id) ON DELETE SET NULL,
        created_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        UNIQUE(document_id, version_number)
      )
    `));

    // ── 30b. Producers (produsen produk — ADMIN-ONLY, docs/arsitektur-produsen.md) ──
    // Dibuat SEBELUM products karena products.producer_id merujuknya. Internal = tanpa baris.
    await tx.execute(sql.raw(`
      CREATE TABLE IF NOT EXISTS "${s}".producers (
        id          UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
        type        TEXT        NOT NULL CHECK (type IN ('member','custom')),
        source_type TEXT        CHECK (source_type IN ('usaha','pesantren','profesional')),
        source_id   UUID,
        member_id   UUID,        -- pemilik, FK public.members via aplikasi (lintas schema)
        name_cache  TEXT,
        custom_name            TEXT,
        custom_whatsapp        TEXT,
        custom_address_detail  TEXT,
        custom_province_id     INTEGER,
        custom_regency_id      INTEGER,
        custom_district_id     INTEGER,
        custom_village_id      TEXT,
        custom_postal_code     TEXT,
        couriers    JSONB,       -- kode kurir RajaOngkir pilihan produsen; NULL = ikut daftar admin (0083)
        brand_name  TEXT,        -- pengajuan produsen (0092)
        product_limit INTEGER,   -- NULL = tanpa batas (produsen lama); hasil pengajuan = 3
        revenue_share_percent NUMERIC(5,2) CONSTRAINT producers_revenue_share_chk CHECK (revenue_share_percent IS NULL OR (revenue_share_percent > 0 AND revenue_share_percent < 100)), -- bagi hasil disepakati saat persetujuan
        application_id UUID,     -- jejak asal; tanpa FK
        notes       TEXT,
        is_active   BOOLEAN     NOT NULL DEFAULT TRUE,
        created_by  UUID,
        created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `));
    await tx.execute(sql.raw(`CREATE INDEX IF NOT EXISTS producers_member_idx ON "${s}".producers(member_id)`));
    await tx.execute(sql.raw(`CREATE INDEX IF NOT EXISTS producers_type_idx   ON "${s}".producers(type)`));
    // Produsen anggota tidak boleh ganda (migration 0075) — index parsial: baris custom (source_id NULL) tidak ikut
    await tx.execute(sql.raw(`CREATE UNIQUE INDEX IF NOT EXISTS producers_source_uniq ON "${s}".producers(source_type, source_id) WHERE source_type IS NOT NULL AND source_id IS NOT NULL`));

    // ── 30b1. Pengajuan Produsen (docs/arsitektur-pengajuan-produsen.md § 8.1) ──
    await tx.execute(sql.raw(`
      CREATE TABLE IF NOT EXISTS "${s}".producer_applications (
        id                    UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
        member_id             UUID        NOT NULL,   -- FK public.members via aplikasi (lintas schema)
        status                TEXT        NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','pending','approved','rejected','cancelled')),
        source_type           TEXT        CHECK (source_type IN ('usaha','pesantren','profesional')),
        source_id             UUID,
        brand_name            TEXT,
        product_kind          TEXT        NOT NULL DEFAULT 'physical' CHECK (product_kind IN ('physical')),
        product_categories    TEXT,
        description           TEXT,
        own_product_declared  BOOLEAN     NOT NULL DEFAULT FALSE,
        offered_share_percent NUMERIC(5,2) CHECK (offered_share_percent IS NULL OR (offered_share_percent > 0 AND offered_share_percent < 100)),
        ops_name              TEXT,
        ops_whatsapp          TEXT,
        team_size             INTEGER     CHECK (team_size IS NULL OR (team_size >= 1 AND team_size <= 999)),
        process_days          INTEGER     CHECK (process_days IS NULL OR (process_days >= 1 AND process_days <= 3)),
        origin_regency_id     INTEGER,
        sample_products       JSONB       NOT NULL DEFAULT '[]'::jsonb,
        process_media         JSONB       NOT NULL DEFAULT '[]'::jsonb,
        document_media        JSONB       NOT NULL DEFAULT '[]'::jsonb,
        links                 JSONB       NOT NULL DEFAULT '[]'::jsonb,
        submitted_at          TIMESTAMPTZ,
        reviewed_at           TIMESTAMPTZ,
        reviewed_by           UUID,
        rejection_reason      TEXT,
        review_note           TEXT,
        producer_id           UUID        REFERENCES "${s}".producers(id) ON DELETE SET NULL,
        created_at            TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at            TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `));
    await tx.execute(sql.raw(`CREATE UNIQUE INDEX IF NOT EXISTS producer_applications_open_uniq ON "${s}".producer_applications(member_id) WHERE status IN ('draft','pending')`));
    await tx.execute(sql.raw(`CREATE INDEX IF NOT EXISTS producer_applications_status_idx ON "${s}".producer_applications(status)`));
    await tx.execute(sql.raw(`CREATE INDEX IF NOT EXISTS producer_applications_member_idx ON "${s}".producer_applications(member_id)`));

    // ── 30b2. Syarat & Ketentuan Produsen (docs/arsitektur-portal-produsen.md § 28) ──
    await tx.execute(sql.raw(`
      CREATE TABLE IF NOT EXISTS "${s}".producer_terms (
        id           UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
        version      INTEGER,     -- NULL selama draf; diisi saat diterbitkan
        title        TEXT        NOT NULL,
        body         TEXT        NOT NULL,   -- JSON Tiptap (string)
        status       TEXT        NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','published')),
        published_at TIMESTAMPTZ,
        published_by UUID,
        created_by   UUID,
        created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `));
    await tx.execute(sql.raw(`CREATE UNIQUE INDEX IF NOT EXISTS producer_terms_version_uniq ON "${s}".producer_terms(version)`));
    await tx.execute(sql.raw(`CREATE INDEX IF NOT EXISTS producer_terms_status_idx ON "${s}".producer_terms(status)`));
    await tx.execute(sql.raw(`
      CREATE TABLE IF NOT EXISTS "${s}".producer_term_acceptances (
        id                UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
        term_id           UUID        NOT NULL REFERENCES "${s}".producer_terms(id) ON DELETE RESTRICT,
        producer_id       UUID        NOT NULL REFERENCES "${s}".producers(id) ON DELETE CASCADE,
        user_id           TEXT        NOT NULL,
        signed_at         TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        body_sha256       TEXT        NOT NULL,
        verification_hash TEXT        NOT NULL,
        ip                TEXT,
        user_agent        TEXT
      )
    `));
    await tx.execute(sql.raw(`CREATE UNIQUE INDEX IF NOT EXISTS producer_term_acceptances_uniq ON "${s}".producer_term_acceptances(term_id, producer_id)`));
    await tx.execute(sql.raw(`CREATE UNIQUE INDEX IF NOT EXISTS producer_term_acceptances_hash_uniq ON "${s}".producer_term_acceptances(verification_hash)`));
    await tx.execute(sql.raw(`CREATE INDEX IF NOT EXISTS producer_term_acceptances_producer_idx ON "${s}".producer_term_acceptances(producer_id)`));

    // ── 30c. Shipping Origins (asal kirim: gudang/pabrik/toko — docs/arsitektur-alamat.md § 20) ──
    // Dibuat SEBELUM products karena products.origin_id merujuknya. producer_id NULL = milik toko/internal.
    await tx.execute(sql.raw(`
      CREATE TABLE IF NOT EXISTS "${s}".shipping_origins (
        id             UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
        producer_id    UUID        REFERENCES "${s}".producers(id) ON DELETE RESTRICT,
        label          TEXT        NOT NULL,
        detail         TEXT        NOT NULL,
        destination_id INTEGER     NOT NULL REFERENCES public.ro_destinations(id),
        is_default     BOOLEAN     NOT NULL DEFAULT FALSE,
        created_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at     TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `));
    await tx.execute(sql.raw(`CREATE INDEX IF NOT EXISTS shipping_origins_producer_idx ON "${s}".shipping_origins(producer_id)`));
    await tx.execute(sql.raw(`CREATE UNIQUE INDEX IF NOT EXISTS shipping_origins_producer_default_uniq ON "${s}".shipping_origins(producer_id) WHERE is_default AND producer_id IS NOT NULL`));
    await tx.execute(sql.raw(`CREATE UNIQUE INDEX IF NOT EXISTS shipping_origins_tenant_default_uniq ON "${s}".shipping_origins(is_default) WHERE is_default AND producer_id IS NULL`));

    // ── 31. Product Categories ─────────────────────────────────────────────
    await tx.execute(sql.raw(`
      CREATE TABLE IF NOT EXISTS "${s}".product_categories (
        id         UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
        slug       TEXT        NOT NULL UNIQUE,
        name       TEXT        NOT NULL,
        parent_id  UUID        REFERENCES "${s}".product_categories(id) ON DELETE SET NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        meta_title TEXT,
        meta_desc  TEXT
      )
    `));

    // ── 29. Products ───────────────────────────────────────────────────────
    await tx.execute(sql.raw(`
      CREATE TABLE IF NOT EXISTS "${s}".products (
        id          UUID           PRIMARY KEY DEFAULT gen_random_uuid(),
        sku         TEXT           UNIQUE,
        slug        TEXT           NOT NULL UNIQUE,
        name        TEXT           NOT NULL,
        description TEXT,
        price       NUMERIC(15,2)  NOT NULL,
        stock       INTEGER        NOT NULL DEFAULT 0,
        images      JSONB          NOT NULL DEFAULT '[]',
        -- SEO dasar (tidak ada di schema awal)
        meta_title      TEXT,
        meta_desc       TEXT,
        -- Open Graph
        og_title        TEXT,
        og_description  TEXT,
        og_image_id     UUID           REFERENCES "${s}".media(id) ON DELETE SET NULL,
        -- Social / Advanced
        twitter_card    TEXT           DEFAULT 'summary_large_image'
                                       CHECK (twitter_card IN ('summary','summary_large_image')),
        focus_keyword   TEXT,
        canonical_url   TEXT,
        robots          TEXT           NOT NULL DEFAULT 'index,follow'
                                       CHECK (robots IN ('index,follow','noindex','noindex,nofollow')),
        schema_type     TEXT           NOT NULL DEFAULT 'Product',
        structured_data JSONB,
        status      TEXT           NOT NULL DEFAULT 'draft'
                                   CHECK (status IN ('active','draft','archived','frozen')),
        category_id  UUID           REFERENCES "${s}".product_categories(id) ON DELETE SET NULL,
        view_count   INTEGER        NOT NULL DEFAULT 0,
        public_price      NUMERIC(15,2),
        member_price      NUMERIC(15,2),
        member_price_tenant_only BOOLEAN NOT NULL DEFAULT FALSE,  -- true = Harga Anggota khusus anggota tenant ini
        producer_id      UUID           REFERENCES "${s}".producers(id) ON DELETE RESTRICT,  -- NULL = produsen internal; produsen yang dipakai tak boleh terhapus (0075)
        product_type      TEXT           NOT NULL DEFAULT 'simple'
                                         CHECK (product_type IN ('simple','variable')),
        attribute_groups  JSONB,
        seller_type       TEXT           NOT NULL DEFAULT 'tenant'
                                    CHECK (seller_type IN ('tenant','mitra')),
        mitra_id     UUID,                      -- FK → mitras.id (set setelah tabel mitras dibuat)
        weight_gram  INTEGER,                   -- berat produk (gram), wajib untuk produk mitra
        brand        TEXT,
        gtin         TEXT,                      -- barcode / ISBN
        condition    TEXT NOT NULL DEFAULT 'new',
        origin_id         UUID           REFERENCES "${s}".shipping_origins(id) ON DELETE RESTRICT,  -- asal kirim produk; NULL = asal utama pemilik (0088)
        free_shipping_mode      TEXT NOT NULL DEFAULT 'none'
                                 CHECK (free_shipping_mode IN ('none','all','regions')),
        free_shipping_provinces JSONB,            -- [{id,name}] RajaOngkir province_id
        free_shipping_cities    JSONB,            -- [{id,name}] RajaOngkir city_id
        pickup_location_name TEXT,                -- lokasi ambil sendiri override (khusus produk tenant, bukan mitra)
        pickup_address       TEXT,
        pickup_maps_url      TEXT,
        created_at   TIMESTAMPTZ    NOT NULL DEFAULT NOW(),
        updated_at   TIMESTAMPTZ    NOT NULL DEFAULT NOW()
      )
    `));

    // ── 30. Orders ─────────────────────────────────────────────────────────
    // customer_id → public.members.id (bukan tenant member)
    await tx.execute(sql.raw(`
      CREATE TABLE IF NOT EXISTS "${s}".orders (
        id               UUID           PRIMARY KEY DEFAULT gen_random_uuid(),
        order_number     TEXT           NOT NULL UNIQUE,
        customer_id      UUID           REFERENCES public.members(id) ON DELETE SET NULL,
        profile_id       UUID           REFERENCES public.profiles(id) ON DELETE SET NULL,
        customer_name    TEXT           NOT NULL,
        customer_email   TEXT,
        customer_phone   TEXT,
        shipping_address TEXT,
        status           TEXT           NOT NULL DEFAULT 'pending'
                                        CHECK (status IN ('pending','paid','processing','shipped','done','cancelled')),
        subtotal         NUMERIC(15,2)  NOT NULL,
        discount         NUMERIC(15,2)  NOT NULL DEFAULT 0,
        total            NUMERIC(15,2)  NOT NULL,
        notes            TEXT,
        created_at       TIMESTAMPTZ    NOT NULL DEFAULT NOW(),
        updated_at       TIMESTAMPTZ    NOT NULL DEFAULT NOW()
      )
    `));

    // ── 31. Order Items ────────────────────────────────────────────────────
    await tx.execute(sql.raw(`
      CREATE TABLE IF NOT EXISTS "${s}".order_items (
        id                       UUID           PRIMARY KEY DEFAULT gen_random_uuid(),
        order_id                 UUID           NOT NULL REFERENCES "${s}".orders(id) ON DELETE CASCADE,
        product_id               UUID           NOT NULL REFERENCES "${s}".products(id),
        product_name             TEXT           NOT NULL,
        sku_at_order             TEXT,
        qty                      INTEGER        NOT NULL,
        price_at_order           NUMERIC(15,2)  NOT NULL,
        subtotal                 NUMERIC(15,2)  NOT NULL,
        commission_rate_snapshot NUMERIC(5,2),
        ikpm_commission_amount   NUMERIC(15,2)
      )
    `));

    // ── 31b. Product Variations ────────────────────────────────────────────
    await tx.execute(sql.raw(`
      CREATE TABLE IF NOT EXISTS "${s}".product_variations (
        id              UUID          PRIMARY KEY DEFAULT gen_random_uuid(),
        product_id      UUID          NOT NULL REFERENCES "${s}".products(id) ON DELETE CASCADE,
        sku             TEXT,
        price           NUMERIC(15,2),          -- nullable — kosong = pakai harga produk induk
        public_price    NUMERIC(15,2),
        member_price    NUMERIC(15,2),
        stock           INTEGER       NOT NULL DEFAULT 0,
        weight_gram     INTEGER,                -- override berat per variasi (gram)
        images          JSONB         NOT NULL DEFAULT '[]',
        attribute_combo JSONB         NOT NULL DEFAULT '{}',
        is_active       BOOLEAN       NOT NULL DEFAULT true,
        created_at      TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
        updated_at      TIMESTAMPTZ   NOT NULL DEFAULT NOW()
      )
    `));

    // ── 32. Mitra Applications ─────────────────────────────────────────────
    await tx.execute(sql.raw(`
      CREATE TABLE IF NOT EXISTS "${s}".mitra_applications (
        id               UUID         PRIMARY KEY DEFAULT gen_random_uuid(),
        member_id        UUID         NOT NULL REFERENCES public.members(id) ON DELETE CASCADE,
        business_id      UUID         NOT NULL REFERENCES public.member_businesses(id) ON DELETE CASCADE,
        motivation            TEXT,
        rajaongkir_city_id    INTEGER,
        rajaongkir_city_name  TEXT,
        status           TEXT         NOT NULL DEFAULT 'pending'
                                      CHECK (status IN ('pending','approved','rejected','cancelled')),
        rejection_reason TEXT,
        applied_at       TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
        reviewed_at      TIMESTAMPTZ,
        reviewed_by      UUID         REFERENCES "${s}".officers(id) ON DELETE SET NULL,
        created_at       TIMESTAMPTZ  NOT NULL DEFAULT NOW()
      )
    `));

    // ── 33. Mitras ─────────────────────────────────────────────────────────
    await tx.execute(sql.raw(`
      CREATE TABLE IF NOT EXISTS "${s}".mitras (
        id                UUID         PRIMARY KEY DEFAULT gen_random_uuid(),
        member_id         UUID         NOT NULL UNIQUE REFERENCES public.members(id) ON DELETE CASCADE,
        business_id       UUID         NOT NULL REFERENCES public.member_businesses(id) ON DELETE CASCADE,
        application_id    UUID         REFERENCES "${s}".mitra_applications(id) ON DELETE SET NULL,
        status            TEXT         NOT NULL DEFAULT 'active'
                                       CHECK (status IN ('active','suspended')),
        suspension_reason TEXT,
        rajaongkir_city_id   INTEGER,
        rajaongkir_city_name TEXT,
        cod_enabled          BOOLEAN      NOT NULL DEFAULT FALSE,
        pickup_enabled       BOOLEAN      NOT NULL DEFAULT FALSE,
        pickup_location_name TEXT,
        pickup_address       TEXT,
        pickup_maps_url      TEXT,
        approved_at       TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
        approved_by       UUID         REFERENCES "${s}".officers(id) ON DELETE SET NULL,
        created_at        TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
        updated_at        TIMESTAMPTZ  NOT NULL DEFAULT NOW()
      )
    `));

    // ── 23. Settings ───────────────────────────────────────────────────────
    await tx.execute(sql.raw(`
      CREATE TABLE IF NOT EXISTS "${s}".settings (
        id         UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
        key        TEXT        NOT NULL,
        "group"    TEXT        NOT NULL DEFAULT 'general'
                               CHECK ("group" IN ('general','contact','payment','display','mail','notif','website','keuangan','toko','donasi','event','forum','ekosistem','seo')),
        value      JSONB       NOT NULL,
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        UNIQUE (key, "group")
      )
    `));

    // ── 24. Menus ──────────────────────────────────────────────────────────
    await tx.execute(sql.raw(`
      CREATE TABLE IF NOT EXISTS "${s}".menus (
        id         UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
        name       TEXT        NOT NULL,
        location   TEXT        NOT NULL UNIQUE
                               CHECK (location IN ('header','footer','sidebar')),
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `));

    // ── 25. Menu Items ─────────────────────────────────────────────────────
    await tx.execute(sql.raw(`
      CREATE TABLE IF NOT EXISTS "${s}".menu_items (
        id         UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
        menu_id    UUID        NOT NULL REFERENCES "${s}".menus(id) ON DELETE CASCADE,
        parent_id  UUID        REFERENCES "${s}".menu_items(id) ON DELETE SET NULL,
        label      TEXT        NOT NULL,
        url        TEXT        NOT NULL,
        target     TEXT        NOT NULL DEFAULT '_self',
        is_active  BOOLEAN     NOT NULL DEFAULT TRUE,
        "order"    INTEGER     NOT NULL DEFAULT 0,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `));

    // ── Tenant Invites (setelah users — FK ke users) ──────────────────────
    // Audit trail undangan pengurus — tidak dihapus saat expired/accepted
    await tx.execute(sql.raw(`
      CREATE TABLE IF NOT EXISTS "${s}".tenant_invites (
        id              UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
        email           TEXT,
        member_id       UUID        REFERENCES public.members(id) ON DELETE CASCADE,
        role            TEXT        NOT NULL
                                    CHECK (role IN ('ketua','sekretaris','bendahara','custom','divisi')),
        custom_role_id  UUID        REFERENCES "${s}".custom_roles(id) ON DELETE SET NULL,
        token           TEXT        NOT NULL UNIQUE,
        delivery_method TEXT        NOT NULL DEFAULT 'manual'
                                    CHECK (delivery_method IN ('email','manual')),
        expires_at      TIMESTAMPTZ NOT NULL,
        accepted_at     TIMESTAMPTZ,
        created_by      UUID        REFERENCES "${s}".users(id) ON DELETE SET NULL,
        created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        CONSTRAINT invites_custom_role_check CHECK (
          (role IN ('ketua','sekretaris','bendahara','divisi') AND custom_role_id IS NULL)
          OR (role = 'custom' AND custom_role_id IS NOT NULL)
        )
      )
    `));

    // ── Vouchers (Diskon & Voucher — Fase 1: berkode, target tenant-only) ────
    // Lihat docs/arsitektur-voucher.md. targetItemIds kosong = berlaku semua item tipe ini.
    await tx.execute(sql.raw(`
      CREATE TABLE IF NOT EXISTS "${s}".vouchers (
        id                       UUID           PRIMARY KEY DEFAULT gen_random_uuid(),
        code                     TEXT           NOT NULL UNIQUE,
        name                     TEXT           NOT NULL,
        description              TEXT,
        discount_type            TEXT           NOT NULL
                                                 CHECK (discount_type IN ('percentage','fixed')),
        discount_value           NUMERIC(15,2)  NOT NULL,
        target_type              TEXT           NOT NULL
                                                 CHECK (target_type IN ('product','ticket','donation')),
        target_item_ids          JSONB          NOT NULL DEFAULT '[]',
        usage_limit              INTEGER,
        usage_limit_per_customer INTEGER,
        used_count               INTEGER        NOT NULL DEFAULT 0,
        restrict_phone           TEXT,
        restrict_email           TEXT,
        valid_from               TIMESTAMPTZ,
        valid_until               TIMESTAMPTZ,
        is_active                BOOLEAN        NOT NULL DEFAULT TRUE,
        -- Promo Produsen (K23): NULL = Promo Tenant (dibuat admin, ditanggung tenant); terisi = dibuat & DITANGGUNG produsen itu
        owner_producer_id        UUID           REFERENCES "${s}".producers(id) ON DELETE RESTRICT,
        created_by               UUID           REFERENCES "${s}".users(id) ON DELETE SET NULL,
        created_at               TIMESTAMPTZ    NOT NULL DEFAULT NOW(),
        updated_at               TIMESTAMPTZ    NOT NULL DEFAULT NOW()
      )
    `));
    await tx.execute(sql.raw(`CREATE INDEX IF NOT EXISTS idx_vouchers_owner_producer ON "${s}".vouchers(owner_producer_id) WHERE owner_producer_id IS NOT NULL`));
    await tx.execute(sql.raw(`CREATE INDEX IF NOT EXISTS idx_vouchers_code ON "${s}".vouchers(code)`));
    await tx.execute(sql.raw(`CREATE INDEX IF NOT EXISTS idx_vouchers_is_active ON "${s}".vouchers(is_active)`));

    // ── 32. Installment Plans ─────────────────────────────────────────────
    // Program cicilan (mis. Nabung Qurban). Default hidden — admin aktifkan manual.
    await tx.execute(sql.raw(`
      CREATE TABLE IF NOT EXISTS "${s}".installment_plans (
        id                UUID           PRIMARY KEY DEFAULT gen_random_uuid(),
        name              TEXT           NOT NULL,
        description       TEXT,
        source_type       TEXT,
        source_id         UUID,
        total_amount      NUMERIC(15,2),
        installment_count INTEGER        NOT NULL,
        interval_days     INTEGER        NOT NULL,
        is_active         BOOLEAN        NOT NULL DEFAULT FALSE,
        is_published      BOOLEAN        NOT NULL DEFAULT FALSE,
        created_at        TIMESTAMPTZ    NOT NULL DEFAULT NOW(),
        updated_at        TIMESTAMPTZ    NOT NULL DEFAULT NOW()
      )
    `));

    // ── 33. Carts (Billing) ───────────────────────────────────────────────
    // Keranjang guest (httpOnly cookie TTL 24 jam). member_id diisi jika user login.
    await tx.execute(sql.raw(`
      CREATE TABLE IF NOT EXISTS "${s}".carts (
        id             UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
        session_token  TEXT        NOT NULL UNIQUE,
        member_id      UUID        REFERENCES public.members(id) ON DELETE SET NULL,
        expires_at     TIMESTAMPTZ NOT NULL,
        created_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at     TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `));

    // ── 33. Cart Items ─────────────────────────────────────────────────────
    // Snapshot harga saat item ditambahkan — tidak live dari produk.
    await tx.execute(sql.raw(`
      CREATE TABLE IF NOT EXISTS "${s}".cart_items (
        id         UUID           PRIMARY KEY DEFAULT gen_random_uuid(),
        cart_id    UUID           NOT NULL REFERENCES "${s}".carts(id) ON DELETE CASCADE,
        item_type  TEXT           NOT NULL
                                  CHECK (item_type IN ('product','ticket','donation','custom')),
        item_id    UUID,
        name       TEXT           NOT NULL,
        unit_price NUMERIC(15,2)  NOT NULL,
        quantity   INTEGER        NOT NULL DEFAULT 1 CHECK (quantity >= 1),
        notes      TEXT,
        sort_order INTEGER        NOT NULL DEFAULT 0,
        -- true HANYA kalau item ditambahkan lewat link "bayar untuk gabung forum" di /gabung —
        -- lihat docs/arsitektur-backbone-ikpm.md § "Pemisahan Donasi vs Registrasi Forum".
        for_gabung_registration BOOLEAN NOT NULL DEFAULT false,
        created_at TIMESTAMPTZ    NOT NULL DEFAULT NOW()
      )
    `));

    // ── 34. Invoices ───────────────────────────────────────────────────────
    // Header universal tagihan. Source polymorphic: cart/order/donation/event_registration/manual.
    await tx.execute(sql.raw(`
      CREATE TABLE IF NOT EXISTS "${s}".invoices (
        id              UUID           PRIMARY KEY DEFAULT gen_random_uuid(),
        invoice_number  TEXT           NOT NULL UNIQUE,
        source_type     TEXT           NOT NULL
                                       CHECK (source_type IN ('cart','order','donation','event_registration','manual')),
        source_id       UUID,
        customer_name   TEXT           NOT NULL,
        customer_phone  TEXT,
        customer_email  TEXT,
        member_id       UUID           REFERENCES public.members(id) ON DELETE SET NULL,
        profile_id      UUID           REFERENCES public.profiles(id) ON DELETE SET NULL,
        subtotal        NUMERIC(15,2)  NOT NULL,
        shipping_total  NUMERIC(15,2)  NOT NULL DEFAULT 0,
        discount        NUMERIC(15,2)  NOT NULL DEFAULT 0,
        total           NUMERIC(15,2)  NOT NULL,
        paid_amount     NUMERIC(15,2)  NOT NULL DEFAULT 0,
        unique_code     INTEGER        NOT NULL DEFAULT 0,
        -- Alamat pengiriman (snapshot saat checkout)
        shipping_address  TEXT,
        shipping_city_id  INTEGER,
        shipping_city_name TEXT,
        shipping_recipient_name  TEXT,   -- penerima paket (snapshot dari buku alamat); NULL = penerima = pembeli (0087)
        shipping_recipient_phone TEXT,
        status          TEXT           NOT NULL DEFAULT 'pending'
                                       CHECK (status IN ('draft','pending','waiting_verification','partial','paid','cancelled','overdue')),
        due_date        DATE,
        stock_alert_sent_at TIMESTAMPTZ,
        notes           TEXT,
        pdf_url         TEXT,
        installment_plan_id UUID       REFERENCES "${s}".installment_plans(id) ON DELETE SET NULL,
        voucher_id            UUID           REFERENCES "${s}".vouchers(id) ON DELETE SET NULL,
        voucher_code           TEXT,
        voucher_discount_total NUMERIC(15,2)  NOT NULL DEFAULT 0,
        created_by      UUID           REFERENCES "${s}".users(id) ON DELETE SET NULL,
        created_at      TIMESTAMPTZ    NOT NULL DEFAULT NOW(),
        updated_at      TIMESTAMPTZ    NOT NULL DEFAULT NOW()
      )
    `));

    // ── 35. Invoice Items ──────────────────────────────────────────────────
    await tx.execute(sql.raw(`
      CREATE TABLE IF NOT EXISTS "${s}".invoice_items (
        id          UUID           PRIMARY KEY DEFAULT gen_random_uuid(),
        invoice_id  UUID           NOT NULL REFERENCES "${s}".invoices(id) ON DELETE CASCADE,
        item_type   TEXT           NOT NULL
                                   CHECK (item_type IN ('product','ticket','donation','custom')),
        item_id     UUID,
        name        TEXT           NOT NULL,
        description TEXT,
        unit_price  NUMERIC(15,2)  NOT NULL,
        quantity    INTEGER        NOT NULL DEFAULT 1,
        total       NUMERIC(15,2)  NOT NULL,
        sort_order  INTEGER        NOT NULL DEFAULT 0,
        -- Seller info (untuk grouping ongkir per penjual)
        seller_type TEXT           NOT NULL DEFAULT 'tenant'
                                   CHECK (seller_type IN ('tenant','mitra')),
        seller_id   UUID,
        -- Produsen pemilik barang (SNAPSHOT saat checkout; NULL = barang toko/internal, atau bukan produk). ADR-0005
        producer_id UUID           REFERENCES "${s}".producers(id) ON DELETE RESTRICT,
        -- Diskon/voucher (per baris — TIDAK PERNAH memotong invoice secara keseluruhan)
        discount_amount NUMERIC(15,2) NOT NULL DEFAULT 0,
        voucher_id      UUID          REFERENCES "${s}".vouchers(id) ON DELETE SET NULL,
        -- Disalin dari cart_items.for_gabung_registration saat checkout
        for_gabung_registration BOOLEAN NOT NULL DEFAULT false,
        -- SNAPSHOT untuk bagi hasil/pencairan (K25): persentase bagian tenant saat checkout (hanya baris ber-produsen) dan penanggung potongan voucher
        producer_share_percent NUMERIC(5,2),
        discount_funded_by     TEXT CHECK (discount_funded_by IN ('tenant','producer'))
      )
    `));

    // ── 36. Invoice Payments (junction) ───────────────────────────────────
    // Satu invoice bisa dilunasi dengan banyak payment (partial/cicilan).
    await tx.execute(sql.raw(`
      CREATE TABLE IF NOT EXISTS "${s}".invoice_payments (
        id         UUID           PRIMARY KEY DEFAULT gen_random_uuid(),
        invoice_id UUID           NOT NULL REFERENCES "${s}".invoices(id) ON DELETE CASCADE,
        payment_id UUID           NOT NULL REFERENCES "${s}".payments(id) ON DELETE CASCADE,
        amount     NUMERIC(15,2)  NOT NULL,
        created_at TIMESTAMPTZ    NOT NULL DEFAULT NOW(),
        UNIQUE (invoice_id, payment_id)
      )
    `));

    // ── Voucher Redemptions (audit trail pemakaian voucher) ────────────────
    // Satu row per invoice yang memakai voucher. cancelled_at diisi kalau invoice terkait
    // dibatalkan (lihat cancelInvoiceAction) — row TIDAK dihapus, cuma tidak dihitung lagi
    // ke usage_limit_per_customer.
    await tx.execute(sql.raw(`
      CREATE TABLE IF NOT EXISTS "${s}".voucher_redemptions (
        id             UUID           PRIMARY KEY DEFAULT gen_random_uuid(),
        voucher_id     UUID           NOT NULL REFERENCES "${s}".vouchers(id) ON DELETE CASCADE,
        invoice_id     UUID           NOT NULL REFERENCES "${s}".invoices(id) ON DELETE CASCADE,
        customer_phone TEXT,
        customer_email TEXT,
        discount_total NUMERIC(15,2)  NOT NULL,
        cancelled_at   TIMESTAMPTZ,
        created_at     TIMESTAMPTZ    NOT NULL DEFAULT NOW()
      )
    `));
    await tx.execute(sql.raw(`CREATE INDEX IF NOT EXISTS idx_voucher_redemptions_voucher ON "${s}".voucher_redemptions(voucher_id)`));
    await tx.execute(sql.raw(`CREATE INDEX IF NOT EXISTS idx_voucher_redemptions_invoice ON "${s}".voucher_redemptions(invoice_id)`));

    // ── 37. Installment Schedules ──────────────────────────────────────────
    // Jadwal termin cicilan per invoice. Dibuat otomatis saat invoice ikut program cicilan.
    await tx.execute(sql.raw(`
      CREATE TABLE IF NOT EXISTS "${s}".installment_schedules (
        id                  UUID           PRIMARY KEY DEFAULT gen_random_uuid(),
        invoice_id          UUID           NOT NULL REFERENCES "${s}".invoices(id) ON DELETE CASCADE,
        installment_plan_id UUID           NOT NULL REFERENCES "${s}".installment_plans(id) ON DELETE RESTRICT,
        term_number         INTEGER        NOT NULL,
        due_date            DATE           NOT NULL,
        amount              NUMERIC(15,2)  NOT NULL,
        payment_id          UUID           REFERENCES "${s}".payments(id) ON DELETE SET NULL,
        paid_at             TIMESTAMPTZ,
        status              TEXT           NOT NULL DEFAULT 'pending'
                                           CHECK (status IN ('pending','paid','overdue')),
        unique_code         INTEGER,
        UNIQUE (invoice_id, term_number)
      )
    `));

    // ── Indexes ────────────────────────────────────────────────────────────
    await tx.execute(sql.raw(`CREATE INDEX IF NOT EXISTS idx_letters_type             ON "${s}".letters(type)`));
    await tx.execute(sql.raw(`CREATE INDEX IF NOT EXISTS idx_letters_status           ON "${s}".letters(status)`));
    await tx.execute(sql.raw(`CREATE INDEX IF NOT EXISTS idx_letters_bulk_parent      ON "${s}".letters(bulk_parent_id)`));
    await tx.execute(sql.raw(`CREATE INDEX IF NOT EXISTS idx_letter_contacts_member   ON "${s}".letter_contacts(member_id)`));
    await tx.execute(sql.raw(`CREATE INDEX IF NOT EXISTS idx_media_member_id          ON "${s}".media(member_id) WHERE member_id IS NOT NULL`));
    await tx.execute(sql.raw(`CREATE INDEX IF NOT EXISTS idx_officers_member_id         ON "${s}".officers(member_id)`));
    await tx.execute(sql.raw(`CREATE INDEX IF NOT EXISTS idx_officers_division_id       ON "${s}".officers(division_id)`));
    await tx.execute(sql.raw(`CREATE INDEX IF NOT EXISTS idx_officers_is_active         ON "${s}".officers(is_active)`));
    await tx.execute(sql.raw(`CREATE INDEX IF NOT EXISTS idx_officers_term_id           ON "${s}".officers(term_id)`));
    // Font dokumen dibekukan saat ditandatangani (migration 0137)
    await tx.execute(sql.raw(`ALTER TABLE "${s}".letters ADD COLUMN IF NOT EXISTS doc_fonts jsonb`));
    await tx.execute(sql.raw(`ALTER TABLE "${s}".meeting_minutes ADD COLUMN IF NOT EXISTS doc_fonts jsonb`));
    await tx.execute(sql.raw(`CREATE INDEX IF NOT EXISTS idx_letter_sigs_letter_id      ON "${s}".letter_signatures(letter_id)`));
    await tx.execute(sql.raw(`CREATE INDEX IF NOT EXISTS idx_order_items_order_id        ON "${s}".order_items(order_id)`));
    await tx.execute(sql.raw(`CREATE INDEX IF NOT EXISTS idx_menu_items_menu_id          ON "${s}".menu_items(menu_id)`));
    await tx.execute(sql.raw(`CREATE INDEX IF NOT EXISTS idx_posts_status               ON "${s}".posts(status)`));
    await tx.execute(sql.raw(`CREATE INDEX IF NOT EXISTS idx_orders_status              ON "${s}".orders(status)`));
    await tx.execute(sql.raw(`CREATE INDEX IF NOT EXISTS idx_transactions_date          ON "${s}".transactions(date)`));
    await tx.execute(sql.raw(`CREATE INDEX IF NOT EXISTS idx_payments_source            ON "${s}".payments(source_type, source_id)`));
    await tx.execute(sql.raw(`CREATE INDEX IF NOT EXISTS idx_payments_status            ON "${s}".payments(status)`));
    await tx.execute(sql.raw(`CREATE INDEX IF NOT EXISTS idx_payments_member_id         ON "${s}".payments(member_id)`));
    // ── View Counter: dedup tracker untuk deduplikasi kunjungan per IP ───────
    await tx.execute(sql.raw(`
      CREATE TABLE IF NOT EXISTS "${s}".content_view_sessions (
        content_type  TEXT          NOT NULL
                                    CHECK (content_type IN ('post','page','event','product','campaign')),
        content_id    UUID          NOT NULL,
        ip_hash       TEXT          NOT NULL,
        viewed_at     TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
        PRIMARY KEY (content_type, content_id, ip_hash)
      )
    `));
    await tx.execute(sql.raw(`CREATE INDEX IF NOT EXISTS idx_cvs_viewed_at ON "${s}".content_view_sessions (viewed_at)`));

    await tx.execute(sql.raw(`CREATE INDEX IF NOT EXISTS idx_disbursements_status       ON "${s}".disbursements(status)`));
    await tx.execute(sql.raw(`CREATE INDEX IF NOT EXISTS idx_disbursements_requested_by ON "${s}".disbursements(requested_by)`));
    await tx.execute(sql.raw(`CREATE INDEX IF NOT EXISTS idx_donations_campaign_id        ON "${s}".donations(campaign_id)`));
    await tx.execute(sql.raw(`CREATE INDEX IF NOT EXISTS idx_donations_member_id          ON "${s}".donations(member_id)`));
    await tx.execute(sql.raw(`CREATE INDEX IF NOT EXISTS idx_campaigns_status             ON "${s}".campaigns(status)`));
    // FK events.linked_campaign_id → campaigns.id (kedua tabel sudah dibuat)
    await tx.execute(sql.raw(`
      ALTER TABLE "${s}".events
        ADD CONSTRAINT events_linked_campaign_id_fk
        FOREIGN KEY (linked_campaign_id) REFERENCES "${s}".campaigns(id) ON DELETE SET NULL
    `));
    // FK events.linked_product_id → products.id
    await tx.execute(sql.raw(`
      ALTER TABLE "${s}".events
        ADD CONSTRAINT events_linked_product_id_fk
        FOREIGN KEY (linked_product_id) REFERENCES "${s}".products(id) ON DELETE SET NULL
    `));
    await tx.execute(sql.raw(`CREATE INDEX IF NOT EXISTS idx_document_versions_document_id ON "${s}".document_versions(document_id)`));
    await tx.execute(sql.raw(`CREATE INDEX IF NOT EXISTS idx_documents_category_id        ON "${s}".documents(category_id)`));
    await tx.execute(sql.raw(`CREATE INDEX IF NOT EXISTS idx_documents_visibility         ON "${s}".documents(visibility)`));
    await tx.execute(sql.raw(`CREATE INDEX IF NOT EXISTS idx_tenant_invites_token         ON "${s}".tenant_invites(token)`));
    await tx.execute(sql.raw(`CREATE INDEX IF NOT EXISTS idx_tenant_invites_email         ON "${s}".tenant_invites(email)`));
    await tx.execute(sql.raw(`CREATE INDEX IF NOT EXISTS idx_tenant_invites_member        ON "${s}".tenant_invites(member_id)`));
    await tx.execute(sql.raw(`CREATE INDEX IF NOT EXISTS idx_carts_session_token          ON "${s}".carts(session_token)`));
    await tx.execute(sql.raw(`CREATE INDEX IF NOT EXISTS idx_carts_member_id             ON "${s}".carts(member_id)`));
    await tx.execute(sql.raw(`CREATE INDEX IF NOT EXISTS idx_cart_items_cart_id          ON "${s}".cart_items(cart_id)`));
    await tx.execute(sql.raw(`CREATE INDEX IF NOT EXISTS idx_invoices_status             ON "${s}".invoices(status)`));
    await tx.execute(sql.raw(`CREATE INDEX IF NOT EXISTS idx_invoices_member_id          ON "${s}".invoices(member_id)`));
    await tx.execute(sql.raw(`CREATE INDEX IF NOT EXISTS idx_invoices_source             ON "${s}".invoices(source_type, source_id)`));
    await tx.execute(sql.raw(`CREATE INDEX IF NOT EXISTS idx_invoice_items_invoice_id    ON "${s}".invoice_items(invoice_id)`));
    await tx.execute(sql.raw(`CREATE INDEX IF NOT EXISTS idx_invoice_payments_invoice_id ON "${s}".invoice_payments(invoice_id)`));
    await tx.execute(sql.raw(`CREATE INDEX IF NOT EXISTS idx_installment_schedules_invoice ON "${s}".installment_schedules(invoice_id)`));
    await tx.execute(sql.raw(`CREATE INDEX IF NOT EXISTS idx_installment_schedules_due   ON "${s}".installment_schedules(due_date, status)`));

    // ── 38. Invoice Shipping Lines ─────────────────────────────────────────
    await tx.execute(sql.raw(`
      CREATE TABLE IF NOT EXISTS "${s}".invoice_shipping_lines (
        id               UUID           PRIMARY KEY DEFAULT gen_random_uuid(),
        invoice_id       UUID           NOT NULL REFERENCES "${s}".invoices(id) ON DELETE CASCADE,
        seller_type      TEXT           NOT NULL
                                        CHECK (seller_type IN ('tenant','mitra')),
        seller_id        UUID,
        -- Produsen yang MENGIRIM paket ini (satu pengiriman per produsen; NULL = toko/internal atau pengiriman lama). ADR-0005
        producer_id      UUID           REFERENCES "${s}".producers(id) ON DELETE RESTRICT,
        seller_name      TEXT           NOT NULL,
        origin_city_id   INTEGER,
        origin_city_name TEXT,
        courier          TEXT,
        service          TEXT,
        service_desc     TEXT,
        etd              TEXT,
        weight_gram      INTEGER,
        cost             NUMERIC(15,2)  NOT NULL,
        free_shipping_discount NUMERIC(15,2),
        tracking_number  TEXT,
        shipped_at       TIMESTAMPTZ,
        delivered_at     TIMESTAMPTZ,
        status           TEXT           NOT NULL DEFAULT 'pending'
                                        CHECK (status IN ('pending','processing','packed','shipped','delivered')),
        delivery_method  TEXT           NOT NULL DEFAULT 'courier'
                                        CHECK (delivery_method IN ('courier','pickup')),
        payment_method   TEXT           NOT NULL DEFAULT 'prepaid'
                                        CHECK (payment_method IN ('prepaid','cod')),
        pickup_location_name TEXT,
        pickup_address       TEXT,
        pickup_maps_url      TEXT,
        tracking_proof_path TEXT,
        tracking_proof_media_id UUID,
        processing_notified_at TIMESTAMPTZ,
        cod_confirmed_at TIMESTAMPTZ,
        cod_payment_id   UUID,
        buyer_confirmed_at TIMESTAMPTZ,   -- pembeli menekan "Sudah diterima" (0095)
        completed_at       TIMESTAMPTZ,   -- pengiriman SELESAI → kredit saldo produsen dibuat
        completion_source  TEXT CHECK (completion_source IN ('buyer','auto')),
        payout_legacy      BOOLEAN NOT NULL DEFAULT FALSE,   -- pesanan model lama, tak pernah dicairkan lewat sistem baru (0097)
        payout_hold_at     TIMESTAMPTZ,   -- TAHAN pencairan (0096)
        payout_hold_reason TEXT,
        payout_hold_by     UUID,
        created_at       TIMESTAMPTZ    NOT NULL DEFAULT NOW(),
        updated_at       TIMESTAMPTZ    NOT NULL DEFAULT NOW()
      )
    `));
    await tx.execute(sql.raw(`CREATE INDEX IF NOT EXISTS idx_invoice_shipping_invoice_id ON "${s}".invoice_shipping_lines(invoice_id)`));
    await tx.execute(sql.raw(`CREATE INDEX IF NOT EXISTS idx_invoice_shipping_seller     ON "${s}".invoice_shipping_lines(seller_type, seller_id)`));

    // ── Batch pengiriman produsen (Portal Produsen, docs/arsitektur-portal-produsen.md § 19) ──
    await tx.execute(sql.raw(`
      CREATE TABLE IF NOT EXISTS "${s}".producer_shipment_batches (
        id            UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
        producer_id   UUID        NOT NULL REFERENCES "${s}".producers(id) ON DELETE RESTRICT,
        name          TEXT        NOT NULL,
        shipping_date DATE        NOT NULL,
        created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        CONSTRAINT producer_shipment_batches_name_uniq UNIQUE (producer_id, name)
      )
    `));
    await tx.execute(sql.raw(`CREATE INDEX IF NOT EXISTS producer_shipment_batches_producer_idx ON "${s}".producer_shipment_batches(producer_id)`));
    await tx.execute(sql.raw(`
      CREATE TABLE IF NOT EXISTS "${s}".producer_shipment_invoices (
        id         UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
        batch_id   UUID        NOT NULL REFERENCES "${s}".producer_shipment_batches(id) ON DELETE RESTRICT,
        invoice_id UUID        NOT NULL REFERENCES "${s}".invoices(id) ON DELETE RESTRICT,
        -- Pengiriman (baris invoice_shipping_lines) yang masuk batch; menggantikan invoice_id sebagai kunci (ADR-0005, dipakai penuh F3)
        shipping_line_id UUID  REFERENCES "${s}".invoice_shipping_lines(id) ON DELETE RESTRICT,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `));
    await tx.execute(sql.raw(`CREATE INDEX IF NOT EXISTS producer_shipment_invoices_invoice_idx ON "${s}".producer_shipment_invoices(invoice_id)`));
    await tx.execute(sql.raw(`CREATE UNIQUE INDEX IF NOT EXISTS producer_shipment_invoices_line_uniq ON "${s}".producer_shipment_invoices(shipping_line_id) WHERE shipping_line_id IS NOT NULL`));
    await tx.execute(sql.raw(`CREATE INDEX IF NOT EXISTS idx_invoice_items_producer ON "${s}".invoice_items(producer_id) WHERE producer_id IS NOT NULL`));
    await tx.execute(sql.raw(`CREATE INDEX IF NOT EXISTS idx_invoice_shipping_producer ON "${s}".invoice_shipping_lines(producer_id) WHERE producer_id IS NOT NULL`));
    await tx.execute(sql.raw(`CREATE INDEX IF NOT EXISTS producer_shipment_invoices_batch_idx ON "${s}".producer_shipment_invoices(batch_id)`));

    // ── Saldo produsen (docs/arsitektur-pencairan-produsen.md § 5/§ 12, migration 0095) ──
    await tx.execute(sql.raw(`
      CREATE TABLE IF NOT EXISTS "${s}".producer_ledger_entries (
        id               UUID          PRIMARY KEY DEFAULT gen_random_uuid(),
        producer_id      UUID          NOT NULL REFERENCES "${s}".producers(id) ON DELETE RESTRICT,
        kind             TEXT          NOT NULL CHECK (kind IN ('sale','shipping','refund_debt','transfer_fee','payout','adjustment')),
        amount           NUMERIC(15,2) NOT NULL,
        invoice_id       UUID          REFERENCES "${s}".invoices(id) ON DELETE RESTRICT,
        invoice_item_id  UUID          REFERENCES "${s}".invoice_items(id) ON DELETE RESTRICT,
        shipping_line_id UUID          REFERENCES "${s}".invoice_shipping_lines(id) ON DELETE RESTRICT,
        status           TEXT          NOT NULL DEFAULT 'available' CHECK (status IN ('available','reserved','paid','void')),
        payout_id        UUID,
        meta             JSONB,
        note             TEXT,
        available_at     TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
        created_at       TIMESTAMPTZ   NOT NULL DEFAULT NOW()
      )
    `));
    await tx.execute(sql.raw(`CREATE INDEX IF NOT EXISTS producer_ledger_producer_idx ON "${s}".producer_ledger_entries(producer_id, status)`));
    await tx.execute(sql.raw(`CREATE UNIQUE INDEX IF NOT EXISTS producer_ledger_sale_uniq ON "${s}".producer_ledger_entries(kind, invoice_item_id) WHERE invoice_item_id IS NOT NULL`));
    await tx.execute(sql.raw(`CREATE UNIQUE INDEX IF NOT EXISTS producer_ledger_ship_uniq ON "${s}".producer_ledger_entries(kind, shipping_line_id) WHERE shipping_line_id IS NOT NULL AND invoice_item_id IS NULL`));
    await tx.execute(sql.raw(`
      CREATE TABLE IF NOT EXISTS "${s}".producer_percent_history (
        id          UUID         PRIMARY KEY DEFAULT gen_random_uuid(),
        producer_id UUID         NOT NULL REFERENCES "${s}".producers(id) ON DELETE CASCADE,
        old_percent NUMERIC(5,2),
        new_percent NUMERIC(5,2) NOT NULL,
        changed_by  UUID,
        created_at  TIMESTAMPTZ  NOT NULL DEFAULT NOW()
      )
    `));
    await tx.execute(sql.raw(`CREATE INDEX IF NOT EXISTS producer_percent_history_producer_idx ON "${s}".producer_percent_history(producer_id, created_at)`));

    // ── Rekening produsen + pengajuan pencairan (docs/arsitektur-pencairan-produsen.md § 13, migration 0096) ──
    await tx.execute(sql.raw(`
      CREATE TABLE IF NOT EXISTS "${s}".producer_bank_accounts (
        id                 UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
        producer_id        UUID        NOT NULL REFERENCES "${s}".producers(id) ON DELETE RESTRICT,
        bank_code          TEXT        NOT NULL,
        bank_name          TEXT        NOT NULL,
        account_number_enc TEXT        NOT NULL,
        account_last4      TEXT        NOT NULL,
        account_holder     TEXT        NOT NULL,
        effective_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        replaced_at        TIMESTAMPTZ,
        created_at         TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `));
    await tx.execute(sql.raw(`CREATE INDEX IF NOT EXISTS producer_bank_accounts_producer_idx ON "${s}".producer_bank_accounts(producer_id, effective_at)`));
    await tx.execute(sql.raw(`
      CREATE TABLE IF NOT EXISTS "${s}".producer_payouts (
        id                 UUID          PRIMARY KEY DEFAULT gen_random_uuid(),
        number             TEXT          NOT NULL UNIQUE,
        producer_id        UUID          NOT NULL REFERENCES "${s}".producers(id) ON DELETE RESTRICT,
        status             TEXT          NOT NULL DEFAULT 'requested' CHECK (status IN ('requested','approved','paid','rejected','cancelled')),
        credits_total      NUMERIC(15,2) NOT NULL,
        debt_total         NUMERIC(15,2) NOT NULL DEFAULT 0,
        adjustment_total   NUMERIC(15,2) NOT NULL DEFAULT 0,
        subtotal           NUMERIC(15,2) NOT NULL,
        transfer_fee       NUMERIC(15,2) NOT NULL DEFAULT 0,
        net_amount         NUMERIC(15,2),
        bank_code          TEXT          NOT NULL,
        bank_name          TEXT          NOT NULL,
        account_number_enc TEXT          NOT NULL,
        account_last4      TEXT          NOT NULL,
        account_holder     TEXT          NOT NULL,
        requested_at       TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
        approved_by        UUID,
        approved_at        TIMESTAMPTZ,
        rejected_reason    TEXT,
        paid_by            UUID,
        paid_at            TIMESTAMPTZ,
        source_bank_label  TEXT,
        proof_media_id     UUID,
        proof_url          TEXT,
        transaction_id     UUID          REFERENCES "${s}".transactions(id) ON DELETE SET NULL,
        note               TEXT,
        created_at         TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
        updated_at         TIMESTAMPTZ   NOT NULL DEFAULT NOW()
      )
    `));
    await tx.execute(sql.raw(`CREATE INDEX IF NOT EXISTS producer_payouts_producer_idx ON "${s}".producer_payouts(producer_id, requested_at)`));
    await tx.execute(sql.raw(`CREATE INDEX IF NOT EXISTS producer_payouts_status_idx ON "${s}".producer_payouts(status)`));
    await tx.execute(sql.raw(`CREATE UNIQUE INDEX IF NOT EXISTS producer_payouts_active_uniq ON "${s}".producer_payouts(producer_id) WHERE status IN ('requested','approved')`));
    // Pengaman DB lapis kedua untuk invarian uang (selain kode aplikasi) — sama dengan migration 0096
    await tx.execute(sql.raw(`ALTER TABLE "${s}".producer_payouts DROP CONSTRAINT IF EXISTS producer_payouts_money_chk`));
    await tx.execute(sql.raw(`ALTER TABLE "${s}".producer_payouts ADD CONSTRAINT producer_payouts_money_chk CHECK (subtotal > 0 AND transfer_fee >= 0 AND (status <> 'paid' OR (proof_url IS NOT NULL AND proof_media_id IS NOT NULL AND transaction_id IS NOT NULL AND net_amount IS NOT NULL AND transfer_fee < subtotal AND net_amount = subtotal - transfer_fee)))`));
    await tx.execute(sql.raw(`
      CREATE TABLE IF NOT EXISTS "${s}".producer_payout_lines (
        id                UUID          PRIMARY KEY DEFAULT gen_random_uuid(),
        payout_id         UUID          NOT NULL REFERENCES "${s}".producer_payouts(id) ON DELETE CASCADE,
        shipping_line_id  UUID,
        label             TEXT          NOT NULL,
        product_amount    NUMERIC(15,2) NOT NULL DEFAULT 0,
        shipping_amount   NUMERIC(15,2) NOT NULL DEFAULT 0,
        adjustment_amount NUMERIC(15,2) NOT NULL DEFAULT 0,
        total             NUMERIC(15,2) NOT NULL,
        sort_order        INTEGER       NOT NULL DEFAULT 0
      )
    `));
    await tx.execute(sql.raw(`CREATE INDEX IF NOT EXISTS producer_payout_lines_payout_idx ON "${s}".producer_payout_lines(payout_id)`));

    // ── 39. SEO Page Overrides (Fase 3, docs/arsitektur-seo.md § 3.3) ───────
    await tx.execute(sql.raw(`
      CREATE TABLE IF NOT EXISTS "${s}".seo_page_overrides (
        id              UUID           PRIMARY KEY DEFAULT gen_random_uuid(),
        page_key        TEXT           NOT NULL UNIQUE,
        meta_title      TEXT,
        meta_desc       TEXT,
        og_title        TEXT,
        og_description  TEXT,
        og_image_id     UUID           REFERENCES "${s}".media(id) ON DELETE SET NULL,
        robots          TEXT           CHECK (robots IN ('index,follow','noindex','noindex,nofollow')),
        updated_at      TIMESTAMPTZ    NOT NULL DEFAULT NOW()
      )
    `));
    await tx.execute(sql.raw(`CREATE INDEX IF NOT EXISTS idx_seo_page_overrides_page_key ON "${s}".seo_page_overrides(page_key)`));

    // ── Default Data ───────────────────────────────────────────────────────
    await tx.execute(sql.raw(`
      INSERT INTO "${s}".accounts (code, name, type) VALUES
        ('1000', 'Aset',               'asset'),
        ('1100', 'Kas dan Bank',       'asset'),
        ('1101', 'Kas Tunai',          'asset'),
        ('1102', 'Bank',               'asset'),
        ('2000', 'Kewajiban',          'liability'),
        ('2100', 'Hutang',             'liability'),
        ('2200', 'Dana Titipan',       'liability'),
        ('2300', 'Hutang Produsen',    'liability'),
        ('2201', 'Dana Titipan Donasi','liability'),
        ('3000', 'Ekuitas',            'equity'),
        ('3100', 'Modal Organisasi',   'equity'),
        ('4000', 'Pendapatan',         'income'),
        ('4100', 'Pendapatan Iuran',   'income'),
        ('4200', 'Pendapatan Donasi',  'income'),
        ('4300', 'Pendapatan Usaha',   'income'),
        ('4400', 'Pendapatan Event',   'income'),
        ('5000', 'Beban',              'expense'),
        ('5100', 'Beban Operasional',  'expense'),
        ('5200', 'Beban Administrasi', 'expense'),
        ('5300', 'Beban Kegiatan',     'expense')
      ON CONFLICT (code) DO NOTHING
    `));

    await tx.execute(sql.raw(`
      INSERT INTO "${s}".menus (name, location) VALUES
        ('Menu Utama', 'header'),
        ('Footer',     'footer')
      ON CONFLICT (location) DO NOTHING
    `));

    // Escape tanda kutip dalam nama org agar aman dimasukkan ke SQL string JSON
    const safeName = (orgName ?? "Organisasi Saya").replace(/'/g, "''").replace(/"/g, '\\"');
    await tx.execute(sql.raw(`
      INSERT INTO "${s}".settings (key, "group", value) VALUES
        ('site_name', 'general', '"${safeName}"'),
        ('site_desc', 'general', '""'),
        ('timezone',  'general', '"Asia/Jakarta"'),
        ('language',  'general', '"id"'),
        ('currency',  'general', '"IDR"')
      ON CONFLICT (key, "group") DO NOTHING
    `));
  });
}
