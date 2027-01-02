# CLAUDE.md — jalajogja Project Brain

## Identitas Project

**Nama platform: Jalakarta** (folder/repo tetap `jalajogja` — jangan campur)

- **Apa**: Platform ekosistem digital Ikatan Keluarga Pondok Modern Gontor (IKPM)
- **Bukan**: SaaS generik untuk semua organisasi — ekosistem ini khusus IKPM Gontor
- **Backbone organisasi** yang didukung (tiga tipe tenant):
  1. **IKPM Cabang** — PC IKPM per wilayah (PC IKPM Yogyakarta, PC IKPM Jakarta, dll)
  2. **Forum** — komunitas tematik di bawah IKPM (Forum Bisnis, Forum Olahraga, dll)
  3. **Angkatan / Marhalah** — komunitas per tahun lulus KMI (Angkatan 2005, 1999 Awal, dll)
- **Registrasi tenant**: diajukan dari jalakarta.com, aktif hanya setelah disetujui admin platform (ADR-0016); admin juga bisa membuat langsung
- **Developer**: Webane (familiar dengan WordPress/PHP, belajar TypeScript/Next.js)

## Stack
- Runtime: Bun
- Framework: Next.js 15 App Router
- Monorepo: Turborepo
- Database: PostgreSQL (schema-per-tenant isolation)
- ORM: Drizzle ORM
- Auth: Better Auth
- Styling: Tailwind CSS v4 + shadcn/ui
- Icons: lucide-react
- Payment: Midtrans, Xendit, iPaymu (manual confirm + QRIS)
- Storage: MinIO (self-hosted)
- Deploy: Docker + Nginx di VPS

## Commands

Package manager: **Bun** (workspaces `apps/*` + `packages/*`, jalankan `bun install` di root).

```bash
bun run dev                              # semua app via turbo dev
bun run dev --filter=@jalajogja/web      # hanya web (port 6202, --turbopack)
bun run build                            # turbo build semua workspace
bun run lint                             # turbo lint (next lint di app web)
bun run type-check                       # tsc --noEmit di semua workspace
bun run clean                            # turbo clean + hapus semua node_modules
```

Database (Drizzle Kit, jalan dari `packages/db` atau via root — cek workspace aktif):
```bash
bun run db:generate   # generate migration dari schema
bun run db:migrate    # jalankan migration
bun run db:push       # push schema langsung (dev only, skip migration file)
bun run db:studio     # buka Drizzle Studio
```

- **Tidak ada test suite** (belum ada Vitest/Jest/file test apapun di repo) — verifikasi lewat `type-check` + jalankan dev server + cek manual di browser.
- Backup/restore DB manual: `scripts/backup-db.sh`, `scripts/restore-db.sh`.
- `AGENTS.md` di root adalah salinan lama CLAUDE.md untuk Codex — **sudah basi** (mis. masih bilang `normalizePhone()` "belum dibuat"). Jangan jadikan acuan; kalau diupdate, source of truth tetap CLAUDE.md ini.

## Cara Claude Harus Bekerja
1. SELALU jelaskan pendekatan dan risikonya sebelum menulis kode
2. SELALU pertimbangkan implikasi multi-tenant di setiap keputusan
3. Pecah task besar menjadi sub-steps yang jelas
4. Jika ada lebih dari satu solusi, tampilkan trade-off-nya
5. Setelah setiap task selesai, update dokumen yang TEPAT — bukan CLAUDE.md langsung:
   fakta arsitektur baru → `docs/arsitektur-<topik>.md` terkait; bug root-cause preventif →
   `docs/lessons-learned.md`; status yang sedang dikerjakan → bagian "Status Project" di
   CLAUDE.md (di-OVERWRITE, bukan ditambah). CLAUDE.md sendiri HANYA untuk fakta global
   lintas-modul yang jarang berubah — kalau ragu taruh di mana, defaultnya BUKAN di sini.
6. Jika menemukan bug atau masalah, catat polanya di `docs/lessons-learned.md` agar tidak terulang
7. Selalu tanya konfirmasi sebelum mengubah arsitektur atau keputusan besar
8. Instruksi sekali-pakai user (mis. "jangan push dulu", "jangan commit dulu") berlaku HANYA
   untuk permintaan itu saat itu — jangan generalisasi jadi mode permanen untuk sesi/task
   berikutnya tanpa diminta ulang secara eksplisit

## Konvensi Kode
- Bahasa komentar: Indonesia
- TypeScript strict mode: aktif
- Selalu gunakan server components kecuali perlu interaktivitas
- Error handling wajib di setiap API route
- Semua fungsi database wajib multi-tenant aware (gunakan tenant schema)
- Penamaan: camelCase untuk variabel/fungsi, PascalCase untuk komponen/types

## Security — Non-Negotiable
> Checklist lengkap + alasan tiap poin: **`docs/arsitektur-keamanan.md`**. Diadaptasi
> 2026-09-08 dari standar `~/sites/master-typescript`, disesuaikan ke stack project ini
> (Next.js Server Actions, Better Auth, isolasi schema-per-tenant — bukan Elysia/JWT custom).

- JANGAN PERNAH hardcode secret/API key/password di kode — selalu dari `process.env`, `.env*`
  sudah di `.gitignore`. **Enforcement otomatis aktif dua lapis**: hook Claude Code
  (`.claude/hooks/secret-scan.sh`) + git hook independen (`.githooks/pre-commit`, wajib
  `git config core.hooksPath .githooks` sekali per clone/mesin).
- Server Action/route handler admin WAJIB `getTenantAccess(slug)` di awal + authorization
  lewat `canAccess`/`hasFullAccess`/`hasReadAccess` (`lib/permissions.ts`) — JANGAN cek
  `role` manual per-action.
- Semua akses tenant WAJIB lewat `createTenantDb(slug)` yang `slug`-nya berasal dari
  `getTenantAccess()` yang sudah tervalidasi ke session — JANGAN pakai `slug`/`tenantId`
  mentah dari body/query request tanpa validasi balik. Query ke data global
  (`public.members`, dst) yang tenant-scoped WAJIB JOIN `tenant_memberships`.
  Ini kategori Critical KHUSUS project ini (isolasi schema-per-tenant, bukan row-level).
- Query DB lewat Drizzle (parameterized otomatis) — raw SQL `sql\`...\`` WAJIB pakai
  interpolasi `${value}`, JANGAN string concatenation manual.
- Upload MinIO WAJIB validasi ukuran + format di server (proses ulang via Sharp, bukan cuma
  trust `file.type` client) + nama file di-generate ulang server-side (`randomUUID()`).
- Pembayaran: manual confirmation (ADR-0002), BUKAN webhook gateway otomatis — jangan
  tambah endpoint webhook payment tanpa ADR baru yang eksplisit Supersedes ADR-0002.
- Setelah bikin Server Action/route handler baru → jalankan skill `jalakarta-security-review`
  sebelum menganggap task selesai. Diingatkan otomatis (warning, bukan block) oleh
  `.claude/hooks/security-review-reminder.sh` tiap edit `*/actions.ts`, `*/route.ts`, atau
  file terkait auth/upload/media/payment.
- Audit menyeluruh (banyak file/modul, sebelum deploy fitur besar) → delegasikan ke subagent
  `security-auditor` (read-only, context terisolasi).

## Arsitektur Kontak (Phone & WhatsApp)
> Detail lengkap: **`docs/arsitektur-kontak.md`**

**Tiga aturan yang tidak boleh dilanggar:**
1. **Input phone/WA** → selalu `<PhoneInput>` dari `components/ui/phone-input.tsx` — tidak boleh `<input type="tel">` biasa
2. **Server insert/update phone/WA** → selalu `normalizePhone()` dari `lib/phone.ts`
3. **Display phone/WA** → selalu `displayPhone()` dari `lib/phone.ts`

**Format DB: E.164** (`+6281234567890`) atau NULL. Default negara: Indonesia (+62).

Yang sudah benar (jangan diubah): `PhoneInput`, `step2-contact.tsx`, `akun/data/page.tsx`, `akun/lengkapi/page.tsx` Step 2.
Yang belum difix: `register-form.tsx`, `event-register-form.tsx`, server actions tanpa normalize → lihat arsitektur.

## UI Standards
- **Halaman publik: TEPAT SATU `<h1>`.** Layout HP + desktop terpisah → `<h1>` di HP, desktop pakai `<DesktopTitle>`;
  HTML dari editor lewat `demoteH1()`. Cek: `bun run scripts/check-h1.ts http://localhost:6210/{slug}` (di `apps/web`).
- **Container width front-end publik: selalu `max-w-7xl mx-auto px-4`** — header, footer, semua section (hero, posts, events, dll) wajib pakai lebar yang sama agar layout proporsional. Jangan pakai `max-w-6xl`, `max-w-5xl`, atau lebar lain kecuali ada alasan desain yang eksplisit.
- **Border dekoratif: selalu sertakan `border-border`** — `border-l`, `border-t`, dst tanpa kelas warna menggunakan warna default browser (hitam). Wajib: `border-l border-border`, `border-t border-border`, dst.
- SEMUA dropdown/select wajib menggunakan Combobox (autocomplete), bukan plain `<select>` HTML
- Implementasi: shadcn/ui Command + Popover pattern
- Untuk data kecil (<100 items): filter client-side
- Untuk data besar (>100 items, misal wilayah): server-side fetch per keystroke / on-open
- Komponen standar: `components/ui/wilayah-select.tsx` untuk wilayah, generic combobox pattern untuk lainnya
- Konsisten di seluruh aplikasi: wizard form, edit form, filter tabel, search, semua

## Public Button System (Front-end Publik)

**Aturan mutlak: SEMUA button/CTA di front-end publik WAJIB pakai sistem ini.**
Jangan pernah buat button baru dengan Tailwind classes manual di komponen publik.

### Dua cara pakai

**Cara 1 — CSS class langsung** (paling ringan, untuk HTML/JSX non-interaktif):
```html
<a href="/daftar" class="btn btn-primary btn-lg">Daftar Sekarang</a>
<button class="btn btn-danger btn-sm">Hapus</button>
<a href="/semua" class="btn btn-ghost btn-xs">Lihat Semua</a>
```

**Cara 2 — React component** (untuk link+button polimorfik, dengan ikon otomatis):
```tsx
import { PublicButton } from "@/components/website/public/ui/public-button";

// Link (href → render <a>)
<PublicButton href="/daftar" variant="primary" size="lg">Daftar Sekarang</PublicButton>

// Button (no href → render <button>)
<PublicButton variant="danger" size="sm" onClick={handleDelete}>Hapus</PublicButton>

// Ikon kiri (← Kembali)
<PublicButton href="/post" variant="ghost" iconLeft="chevron" icon="none">Kembali</PublicButton>

// Override ikon
<PublicButton variant="primary" icon="heart">Donasi</PublicButton>
```

### Variant dan use case

| CSS Class | Variant | Kegunaan | Ikon Default |
|---|---|---|---|
| `btn-primary` | primary | CTA utama, warna primer tenant | ArrowRight |
| `btn-secondary` | secondary | Alternatif, warna sekunder tenant | Zap |
| `btn-dark` | dark | Kontras di section terang | ArrowUpRight |
| `btn-light` | light | Kontras di section gelap/hero | ArrowRight |
| `btn-outline-primary` | outline-primary | Ringan beridentitas, filter aktif | ChevronRight |
| `btn-outline-dark` | outline-dark | Netral, pagination, navigasi | MoveRight |
| `btn-ghost` | ghost | "Lihat Semua", "Kembali" — tidak mencolok | ChevronRight |
| `btn-danger` | danger | Hapus, aksi destruktif | Trash2 |

### Ukuran

| CSS Class | Kegunaan |
|---|---|
| `btn-xs` | Badge/chip kecil, inline teks |
| `btn-sm` | Header, pagination, secondary action |
| `btn-md` | Default — form, card CTA |
| `btn-lg` | Hero CTA, section CTA |
| `btn-xl` | Landing page besar |

### Ikon yang tersedia (prop `icon` / `iconLeft`)
`arrow` · `arrow-up` · `move` · `chevron` · `zap` · `sparkles` · `send` · `download` · `calendar` · `cart` · `heart` · `external` · `trash` · `x` · `plus` · `minus` · `check` · `none`

### File
- **CSS**: `apps/web/app/globals.css` — `@layer utilities { .btn ... }`
- **Component**: `apps/web/components/website/public/ui/public-button.tsx`

### Catatan implementasi
- Semua variant pakai CSS variables (`--primary`, `--secondary`, `--foreground`) → warna otomatis ikut tema tenant dari settings/display
- Bentuk kapsul (`border-radius: 9999px`) — tidak boleh diubah ke `rounded-lg` atau lainnya
- Hover effect: `opacity + translateY(-1px)` + shadow; active: `translateY(0)`
- `btn-full` untuk lebar penuh (form submit)
- Komponen `PublicButton` polimorfik: auto jadi `<a>` kalau ada prop `href`, jadi `<button>` kalau tidak

## Keputusan Arsitektur & Database (ADR)
Keputusan besar yang sudah dikunci dipindah ke `docs/decisions/` (format ADR, tidak
diedit setelah `Accepted` — kalau keputusan berubah, buat ADR baru dengan
"Supersedes ADR-XXXX"):
- Multi-tenant via schema isolation → `docs/decisions/adr-0001-multi-tenant-schema-isolation.md`
- Payment wajib konfirmasi manual → `docs/decisions/adr-0002-payment-manual-confirmation.md`
- Pattern tabel tenant (Drizzle pgSchema factory, FK via DDL, enum-as-text) → `docs/decisions/adr-0003-tenant-table-pattern.md`
- Auth stack (Better Auth + Drizzle adapter, tabel di public schema) → `docs/decisions/adr-0004-auth-stack-better-auth.md`
- Pengiriman per produsen (satu pengiriman/ongkir/resi per produsen per invoice; batch memuat pengiriman) → `docs/decisions/adr-0005-pengiriman-per-produsen.md`

Fakta stack singkat (bukan keputusan yang butuh rationale panjang):
- Storage: self-hosted MinIO di VPS
- Monorepo: Turborepo, workspace Bun
- Port dev: 6202 (frontend + API dalam satu Next.js app) — `bun run dev --filter=@jalajogja/web`. Port 6201 dicadangkan untuk API server terpisah di masa depan.
- Double-entry accounting + helpers (`recordExpense`/`recordIncome`/`recordTransfer`/`generateFinancialNumber`) → `docs/arsitektur-keuangan.md`
- Struktur `packages/db/src/` (client, tenant-client, schema/public, schema/tenant, helpers) → lihat kode langsung, sudah jarang berubah

Model identitas & level akses (federated member identity, 3 level akses, routing
pasca-login) — **jangan diduplikasi di sini**, referensi utamanya:
- `docs/arsitektur-keanggotaan.md` — identitas global anggota lintas tenant
- `docs/arsitektur-akun.md` — 3 level akses (Pengurus/Anggota/Publik) + routing

## Peta Dokumen Tambahan
> Topik-topik ini tidak punya section tersendiri di atas — kalau task menyangkut salah satu,
> baca file-nya langsung, jangan asumsikan "belum ada dokumentasinya".

| Topik | Dokumen |
|---|---|
| Laporan Tahunan (format PP IKPM, kegiatan per Program Pokok) | `docs/rencana-laporan-tahunan.md` |
| Pendaftaran organisasi di platform (ajukan → disetujui) — tahap 1 (identitas platform, migration 0138) dan tahap 2 (halaman depan, daftar, masuk) dan tahap 3 (pengajuan + persetujuan, migration 0139) selesai | `docs/rencana-pendaftaran-tenant.md` |
| Add-on Ongkos Kirim (RajaOngkir, dropship mitra) | `docs/arsitektur-addon-ongkir.md` |
| Section landing "CTA" | `docs/arsitektur-cta-section.md` |
| Section landing "Keunggulan/Layanan" | `docs/arsitektur-keunggulan-section.md` |
| Section landing "Tentang Kami" | `docs/arsitektur-tentang-kami-section.md` |
| `SectionTitleBlock` (blok judul standar semua section) | `docs/arsitektur-section-title-block.md` |
| Alur front-end donasi publik (detail, bukan skema) | `docs/arsitektur-donasi-alur.md` |
| Editor Tiptap & Content Renderer Universal | `docs/arsitektur-editor.md` |
| Ekosistem Sinergi Anggota (interkoneksi Usaha/Profesional/Pesantren) | `docs/arsitektur-ekosistem.md` |
| Bergabung ke tenant tipe Forum (pendaftaran) | `docs/arsitektur-gabung-forum.md` |
| Header & footer publik (semua desain) | `docs/arsitektur-header-footer-publik.md` |
| Import Anggota bulk (Excel/CSV) | `docs/arsitektur-import-anggota.md` |
| Import/Export Post WordPress (WXR) | `docs/arsitektur-import-export-post-wordpress.md` |
| Koneksi Instagram otomatis (Graph API) | `docs/arsitektur-instagram-embed.md` |
| Integrasi KBLI (klasifikasi usaha) — perencanaan, belum dieksekusi | `docs/arsitektur-integrasi-kbli.md` |
| Mobile shell (header global, sticky bar, aturan spacer) | `docs/arsitektur-mobile-shell.md` |
| Alamat: buku alamat per orang + data tujuan RajaOngkir lokal (read-through, anggaran 100 panggilan/hari) + cache ongkir DB — P0–P5 + P4 Tahap A/B SEMUA DEPLOYED di VPS 2026-11-02 (migration 0084–0089 jalan; struktur asal kirim lama sudah dihapus setelah cadangan). Tahap A (asal kirim) terverifikasi user; UI buku alamat/checkout alamat tersimpan belum dikonfirmasi uji browser. Sisa: mitra ke struktur asal yang sama, alamat pickup khusus produk. Detail § 21–22. | `docs/arsitektur-alamat.md` |
| Notifikasi Email (paritas WA, fallback SMTP platform, preset Gmail/Resend, From per domain) — SELESAI + deployed 2026-10-30 | `docs/arsitektur-notifikasi-email.md` |
| Notifikasi PJ modul (digest + verifikasi bendahara via tautan) — keuangan+keanggotaan+toko+donasi+event SELESAI KODE 2026-10-10, belum deploy | `docs/arsitektur-notifikasi-pengurus.md` |
| Produsen produk (admin-only: internal/anggota/custom) — deployed 2026-10-09 | `docs/arsitektur-produsen.md` |
| Portal Produsen + Profil/Gudang + Cetak Label + Buat Batch masal + Pengiriman per Produsen (F1–F5) + **Syarat & Ketentuan Produsen + TTD digital (§ 28, deployed)** + **Dashboard Produsen (§ 29, push 2026-11-04)** — baca "PETA STATUS" di bagian atas dokumen (deploy: sampai § 24 F3, 2026-11-01; uji browser F2–F3 belum); definisi fitur terkunci § 18 | `docs/arsitektur-portal-produsen.md` |
| Pengajuan Produsen (anggota mengajukan, kurasi pengurus, batas produk, produsen multi-tenant) — **KODE SELESAI P1–P7 + deployed 2026-11-03**; asumsi terbuka di § 19 | `docs/arsitektur-pengajuan-produsen.md` |
| Produk & Voucher dikelola Produsen (form bersama, voucher dua jenis, bagi hasil, pembekuan, gratis ongkir; keputusan K18–K40) — **DEPLOYED 2026-11-04** | `docs/arsitektur-produk-produsen.md` |
| Pencairan dana produsen (saldo/ledger per pengiriman, rekening, pengajuan→setujui→transfer+bukti wajib, refund→hutang, tahan, pesanan model lama, notifikasi) — **DEPLOYED 2026-11-04 (migration 0095–0097, 2 cron)**; runbook § 13.4, temuan § 13.7–13.8 | `docs/arsitektur-pencairan-produsen.md` |
| Modul Pengurus (pengurus, divisi, akses dashboard) | `docs/arsitektur-pengurus.md` |
| Penulis & Editor Post (byline system) | `docs/arsitektur-penulis-post.md` |
| Data Pesantren anggota | `docs/arsitektur-pesantren.md` |
| Data Profesional anggota — perencanaan, belum dieksekusi | `docs/arsitektur-profesional.md` |
| Role & User Management (custom role, permission matrix) | `docs/arsitektur-role-user.md` |
| Taksonomi bidang usaha spesifik/sub-sektor | `docs/arsitektur-usaha-taxonomy-gemini.md` |
| Data Usaha anggota (`/akun/usaha`) | `docs/arsitektur-usaha.md` |

## Arsitektur Website (Dashboard CMS + Front-end Publik)
> **Peta/indeks SEMUA dokumen front-end publik** (header, footer, landing, post, card+section,
> direktori, akun, SEO, gallery, dll — 14 dokumen dirangkai jadi satu peta rute + struktur file):
> **`docs/arsitektur-frontend-publik.md`** — mulai dari sini kalau kerja di front-end publik.
> Detail lengkap — dashboard CMS, domain routing, front-end publik, caching, open questions: **`docs/arsitektur-website.md`**
> Detail lengkap — tiga fase routing, masalah custom domain, roadmap perbaikan: **`docs/arsitektur-domain.md`**
> SEO helper, bug `og:type` + Twitter images, rencana Related Posts: **`docs/arsitektur-seo.md`**
> Section "Strip Modul" (katalog 8 modul, 2 desain, fallback foto berlapis): **`docs/arsitektur-strip-modul.md`**

- Dashboard CMS (`/{slug}/website/`): posts, pages, kategori, tag — **SELESAI**
- **Halaman Legal Singleton** — `terms` (Syarat dan Ketentuan) dan `privacy` (Kebijakan Privasi): template terkunci, satu per tenant, buat via tombol khusus di list pages, render `DefaultTemplate` di front-end
- Domain routing 3 fase (path → subdomain → custom domain) — schema selesai, middleware Fase 2–3 saat front-end
- Front-end publik Layer 1–4 — **SELESAI** (header/footer, homepage, post cards, section post, search)
- Route group `(public)` sudah ada, donasi/event/dokumen/surat sudah render publik
- **View Counter** — ✅ SELESAI: `lib/view-counter.ts` + integrasi post detail (`after()` + bot detection) + kolom admin. Arsitektur di `docs/arsitektur-views-count.md`.
- **Gallery System** — komponen universal (Grid + Lightbox + Carousel + Picker + Tiptap Block); arsitektur di `docs/arsitektur-gallery.md`; dipakai di: produk, event, donasi, editor, landing section

### Sistem Card + Section (Universal)
> Arsitektur lengkap semua tipe konten: **`docs/arsitektur-card-section.md`**
> Detail Post Card: **`docs/arsitektur-template-post-card.md`**
> Detail Section Post: **`docs/arsitektur-section-post.md`**

Satu arsitektur berlaku untuk semua tipe konten publik: Post, Produk, Event, Campaign/Donasi.
Pola: `{Type}Section (fetch)` → `{Type}DesignN (layout)` → `{Type}Card (render)`.

**Post Card — ✅ Selesai**
- 6 variant: `klasik` | `list` | `overlay` | `ringkas` | `judul` | `ticker`
- 5 section design: Hero 3 Kolom | Klasik | Twin Columns | Trio Column | Carousel
- URL: `/{slug}/post` (arsip) | `/{slug}/post/{postSlug}` (detail)

**Produk Card + Section — ✅ Selesai**
- 3 variant: `grid` | `list` | `ringkas`
- 3 section design: Grid 4 kolom | Showcase 1+4 | Carousel
- URL: `/{slug}/produk` (arsip ✅) | `/{slug}/produk/{slug}` (detail ✅) | `/produk/kategori/{slug}` (✅)
- Cover dari `images[0]` JSONB (bukan coverId); support harga 3 tier + badge Mitra

**Event Card + Section — ✅ Selesai**
- 3 variant: `grid` | `list` | `ringkas` — `components/website/public/event-cards/`
- 3 section design: Design 1 | Design 2 | Design 3 — `sections/events/`
- Terdaftar di landing-template + section-editors + page-templates
- URL: `/{slug}/agenda` (arsip ✅) | `/{slug}/agenda/{slug}` (detail ✅)
- Filter kategori + toggle Mendatang/Semua Event

**Campaign Card + Section — ✅ Selesai**
- 3 variant: `grid` | `list` | `ringkas`
- 3 section design: Grid | Unggulan | Daftar
- URL: `/{slug}/campaign` (arsip ✅) | `/{slug}/campaign/{slug}` (detail ✅ — tab Detail+Donatur)
- `progressPercent` pre-computed; terkumpul selalu tampil meski tanpa target

**`PostsSectionTitle`** dipakai ulang semua tipe — sudah generik (title + href + "Lihat Semua").
**Menambah card/design/tipe baru** → lihat panduan di `docs/arsitektur-card-section.md`.

### Public Link Picker (URL Autocomplete)
> Detail lengkap: **`docs/arsitektur-public-link-picker.md`**

Komponen autocomplete universal untuk memilih URL front-end publik. Dipakai di admin di mana saja
ada field link ke halaman website organisasi (nav menu, CTA section, widget area, dll).

**Inventaris URL:**
- **14 rute statis**: beranda, post, agenda, produk, campaign, anggota, pesantren, usaha, statistik, keranjang, login, register, akun, transaksi
- **9 tipe konten dinamis** (dari DB): pages, posts, post-category, post-tag, products, product-category, campaigns, pesantren detail, usaha detail

**URL konten dinamis — pattern:**
```
/{slug}/{pageSlug}              → halaman statis
/{slug}/post/{postSlug}         → post individual
/{slug}/post?category={slug}    → post by kategori (query param, bukan path!)
/{slug}/post?tag={slug}         → post by tag (query param)
/{slug}/produk/{productSlug}    → produk individual
/{slug}/produk/kategori/{slug}  → produk by kategori
/{slug}/campaign/{slug}         → campaign/donasi individual
/{slug}/pesantren/{id}          → pesantren detail
/{slug}/usaha/{id}              → usaha detail
```

**File yang sudah dibuat (✅ SELESAI):**
```
lib/public-url-registry.ts            → daftar statis + helper buildPublicUrl()
app/api/ref/public-links/route.ts     → GET ?slug=&q=, max 5 per tipe, grouped
components/ui/public-link-picker.tsx  → Command + Popover, debounce 300ms
```

**Integrasi yang sudah ada:**
- `components/settings/website-settings-client.tsx` — nav menu builder pakai `<PublicLinkPicker>`
- Phase 3 (section editor CTA) — belum diintegrasikan ke semua field CTA di section editor

- **Status: ✅ Phase 1+2+3 (nav menu) SELESAI. Section editor CTA belum semua.**

### Widget Area System
> Detail lengkap: **`docs/arsitektur-sidebar.md`**

Sistem **named widget area** — area konten yang dikonfigurasi admin via DnD section builder,
dan bisa di-drop di mana saja di front-end cukup dengan `<WidgetArea id="..." tenantSlug={slug} />`.
Analogi `dynamic_sidebar()` di WordPress.

- Instance pertama: `default-sidebar` — tampil di sisi kanan post (archive + detail)
- Storage: `settings` key `widget_areas`, group `website` — JSONB `Record<string, SidebarSection[]>`
- Satu key menampung semua named areas — nambah area baru tidak butuh perubahan schema
- Phase 1: section type **posts** — filter `recent | popular | category | tag`, limit 1–10, display `PostCardList`
- `popular` memanfaatkan `view_count` dari view counter
- Admin route: `/{slug}/website/pengaturan` — nav item baru (gantikan Komentar coming-soon)
- Render publik: `<WidgetArea>` SERVER component, `hidden lg:block`, `w-72`
- DnD: `@dnd-kit/core` + `@dnd-kit/sortable` + `@dnd-kit/utilities`
- **Status: ✅ SELESAI** — `components/website/public/widget-area.tsx` live di post archive + detail

## Arsitektur Shell UI Dashboard

### Struktur Komponen
```
components/dashboard/
├── sidebar.tsx         — sidebar desktop, SERVER component
├── sidebar-nav.tsx     — nav items + active state, CLIENT component (butuh usePathname)
├── user-menu.tsx       — dropdown user + sign out, CLIENT component (butuh signOut + useState)
├── mobile-sidebar.tsx  — drawer overlay mobile, CLIENT component (butuh useState)
└── header.tsx          — tidak dipakai langsung; UserMenu di-embed langsung di layout
```

### Struktur Route Dashboard
```
app/(dashboard)/[tenant]/
├── layout.tsx              → wraps SEMUA halaman /{slug}/* — auth check di sini
├── page.tsx                → /{slug} → redirect ke /{slug}/dashboard
├── dashboard/
│   └── page.tsx            → /{slug}/dashboard
├── members/
│   ├── actions.ts          → Server Actions: create, update, removeMemberFromTenant
│   ├── page.tsx            → /{slug}/members — list + search + filter + pagination
│   ├── new/page.tsx        → /{slug}/members/new — form tambah anggota
│   └── [id]/
│       ├── page.tsx        → /{slug}/members/{id} — detail anggota
│       ├── delete-button.tsx → CLIENT component, inline confirm
│       └── edit/page.tsx   → /{slug}/members/{id}/edit — form edit anggota
├── toko/                   → /{slug}/toko/*
│   ├── actions.ts          → SEMUA server actions toko (produk + pesanan + kategori)
│   ├── layout.tsx          → toko shell: TokoNav (sub-nav kiri) + slot konten kanan
│   ├── page.tsx            → redirect ke /toko/produk
│   ├── produk/
│   │   ├── page.tsx        → list produk: grid + filter status + search + pagination
│   │   ├── new/page.tsx    → pre-create draft → redirect ke edit
│   │   └── [id]/edit/page.tsx → full editor: ProductForm (Tiptap + MediaPicker + SeoPanel)
│   ├── pesanan/
│   │   ├── page.tsx        → list pesanan: tabel (orders lama) + "Pesanan via Keranjang" (invoices cart)
│   │   ├── new/page.tsx    → buat pesanan manual (fetch produk aktif → OrderCreateClient)
│   │   ├── [id]/page.tsx   → detail pesanan (orders table lama: info + items + pembayaran + OrderActions)
│   │   └── invoice/
│   │       └── [invoiceId]/page.tsx → fulfillment page (5-stage timeline + resi input + items)
│   └── kategori/
│       └── page.tsx        → CRUD kategori produk (inline create)
├── website/                → /{slug}/website/*
├── letters/                → /{slug}/letters/* (keluar, masuk, nota, template)
├── finance/                → Keuangan (Pemasukan, Pengeluaran, Jurnal, Akun, Laporan, Billing)
└── settings/               → /{slug}/settings/*
```

### Pola Layout Dashboard
- `TenantLayout` mengambil `session` + `getTenantAccess()` satu kali untuk semua child
- Child page tidak perlu query ulang data tenant/user dasar
- Data spesifik modul (list anggota, dll) tetap diambil di page masing-masing

### Dashboard Home (`/{slug}/dashboard`)
- Komponen wajib: `StatCard` (angka ringkasan) dan `ModuleCard` (kartu navigasi per modul) —
  dipakai konsisten, jangan reimplementasi kartu ad-hoc per modul baru.
- Semua modul ditampilkan tanpa filter role (keputusan disengaja, bukan gap keamanan — akses
  aktual tetap dicek per-halaman via middleware/guard, ini murni landing page navigasi).

## Status Project
- [x] Setup monorepo & dependencies
- [x] Database schema (public + tenant schema)
- [x] Auth system (login, register, multi-role)
- [x] Shell UI (sidebar, header, user menu, mobile drawer)
- [x] **Dashboard Admin `/app/{slug}/dashboard`** — ringkasan live lintas modul (KPI, grafik tren 30 hari, perlu tindakan, quick actions). Detail di lesson `[2026-07-16]` di bawah.
- [x] Modul Anggota (list, tambah, detail, edit, hapus dari cabang)
- [x] Member Wizard 4-step (identitas, kontak+alamat, pendidikan, usaha)
- [x] Domain routing schema (subdomain + custom_domain + status columns)
- [x] Modul Settings (7 sections: general, domain, contact, payment, display, email, notifications)
- [x] Media Library (upload, grid/list view, MediaPicker, metadata edit)
- [x] SEO Module (helpers, SeoPanel, snippet preview, social preview, score)
- [x] Website Module (Posts + Pages + Block Editor + SeoPanel + Featured Image)
- [x] Kategori & Tag (CRUD + inline add di post editor, autocomplete tag dengan comma creation)
- [x] Modul Toko (Produk + Pesanan + Kategori + MediaPicker multi-gambar)
- [x] Modul Pengurus (divisions, officers, letter_signatures schema + UI)
- [x] Modul Surat — CRUD dasar (schema + keluar + masuk + nota + template + jenis surat)
- [x] Modul Surat lanjutan — TTD digital, QR verifikasi, halaman publik verifikasi, PDF Playwright
- [ ] Komentar — **DITUNDA** (deprioritized, bukan kebutuhan utama saat ini)
- [x] Modul Surat — Mail Merge Bulk (kirim surat massal ke banyak penerima, picker anggota + kontak)
- [x] Modul Surat — Manajemen Kontak (letter_contacts CRUD, menu Kontak di nav)
- [ ] **Modul Surat — sisa fitur**: inter-tenant, attachment MediaPicker
- [x] **Modul Surat — Layout TTD + signing via URL** — SELESAI SEMUA — lihat `docs/arsitektur-tandatangan.md`
      - Layer 1: `lib/letter-signature-layout.ts` ✅
      - Layer 2: `components/letters/signature-block.tsx` ✅
      - Layer 3: `components/letters/signature-slot-manager.tsx` ✅ (mode "form" + mode "detail")
      - Layer 4: `lib/letter-html.ts` ✅
      - Layout picker + assign combobox di `letter-form.tsx` (di bawah body, selalu tampil) ✅
      - `syncSignatureSlotsAction` — reconcile slot state ke DB saat save ✅
      - Edit/new pages: fetch `availableOfficers` (dengan `userRole`) + `initialSlots` ✅
      - Detail pages: `mode="detail"` + fetch `userRole` via tenant.users JOIN ✅
      - Halaman publik `/(public)/[tenant]/sign/[token]` ✅
      - Token expiry 30 hari + migration SQL tenant existing ✅
- [x] Keuangan — SELESAI (Pemasukan, Pengeluaran, Jurnal, Akun, Dashboard, Laporan 4 jenis + CSV export); integrasi Toko/Donasi/Event → universal payments; Budget belum ada UI — arsitektur di `docs/arsitektur-keuangan.md`
- [x] **Billing Phase 1** — schema 7 tabel + nav + dashboard invoice (list/create/detail + partial payment)
- [x] **Billing Phase 2** — cart + checkout + halaman publik (`/keranjang`, `/checkout`, `/invoice/[id]`) SELESAI. Item type product/ticket/donation menunggu halaman publik masing-masing modul.
- [x] **Billing Phase 3** — Toko + Donasi + Event semua sudah terintegrasi (invoice otomatis via `createLinkedInvoice`). Billing dashboard tampilkan badge sumber untuk semua tipe. ✅
- [~] **Billing sisa** — item picker di invoice manual admin (produk+tiket+donasi), PDF, cicilan UI. **DITUNDA**.
- [x] **Billing Phase 4 — Fulfillment** — 5-stage pengiriman (pending→processing→packed→shipped→delivered), `updateFulfillmentStatusAction`, halaman admin `/toko/pesanan/invoice/[invoiceId]`, `FulfillmentCard` + `FulfillmentTimeline`, lightbox bukti transfer, pelanggan lihat 5 status di `/akun/transaksi`. Detail di `docs/arsitektur-fulfillment.md`.
- [x] **Kode Unik Transaksi** — nominal Rp 100–999 per invoice untuk identifikasi transfer masuk. Setting toggle di `/settings/payment`. Arsitektur di `docs/arsitektur-kode-unik.md`. **SELESAI** — bug `submitPaymentProofAction` tidak include kode unik (invoice nyangkut partial) + bug race condition double-payment sudah difix (2026-07-12).
- [x] **Diskon & Voucher (Fase 1 — berkode)** — memotong `invoice_items.total` PER ITEM (produk/tiket/donasi/qurban), tidak pernah invoice keseluruhan. Voucher 100% → checkout Rp 0 auto-lunas TANPA kode unik. Admin CRUD `/finance/billing/voucher/*`, preview+input kode di halaman checkout publik. Arsitektur di `docs/arsitektur-voucher.md`. **Kode SELESAI (2026-07-19)** — migration `0034_vouchers.sql` belum dijalankan di VPS, belum dites manual end-to-end. Fase 2 (diskon otomatis tanpa kode, target mitra) **DITUNDA**.
- **Prinsip**: front-end pakai cart universal, admin pakai invoice manual — SATU infrastruktur. Fulfillment terpisah dari payment. Detail di `docs/arsitektur-billing.md` + `docs/arsitektur-fulfillment.md`.
- [x] Donasi / Infaq — arsitektur di `docs/arsitektur-donasi.md` (schema + CRUD + SEO + kategori) + **Registry Desain Kartu Arsip** (setting bernomor "Desain 1/2/..." di `/donasi/pengaturan`, pola sama Hero/Strip Modul — setiap desain WAJIB grid desktop/list mobile, § 14m — § 14j dan § 14l dua putaran koreksi sebelumnya, keduanya superseded) + **Info Block Polimorfik** (slot info card yang beda per tipe campaign — progress bar vs harga+ketersediaan qurban, terbuka untuk sub-tipe qurban baru nanti seperti patungan/tabungan) — § 14k + **Desain 2 "Modern Capsule"** (card, sumber `design-refs/Bantuanku/`, donor count) — setting arsip adalah satu sumber kebenaran, section landing "Grid Donasi" otomatis ikut (bukan pilihan terpisah) — § 14o, § 14n ditandai superseded — sekalian fix bug pre-existing `CampaignsEditor` yang belum pernah punya picker Design Layout
- [x] Event — arsitektur di `docs/arsitektur-event.md` — semua Step 1–6 selesai + fitur tiket wajib anggota (`requires_membership`, commit `4f3c185`) + **Tab Peserta & Statistik** (commit `9cf2b12`, migration 0023) + **E10 Donation Prompt UI** (routing kondisional cart vs direct, migration 0024+0025)
- [~] **Event — Multi-Tiket per Transaksi (quantity + multi-peserta dalam satu checkout, integrasi custom form)** — RENCANA, baru dokumentasi (§ "RENCANA — Multi-Tiket per Transaksi" di `docs/arsitektur-event.md`), belum dieksekusi. Saat ini 1 registrasi = 1 tiket = 1 orang, tidak ada quantity.
- [~] **Event — Check-in via Scan Kamera (QR)** — kode SELESAI (migration `0063_event_checkin_token.sql`, `checkInByTokenAction`, komponen `event-qr-scanner.tsx` pakai `html5-qrcode`), type-check + build bersih. Migration belum jalan di VPS, kode belum di-push/dites end-to-end di browser (admin perlu login). Detail: `docs/arsitektur-event.md` § "Check-in via Scan Kamera (QR)".
- [x] Dokumen — arsitektur di `docs/arsitektur-document.md` (schema + CRUD + versioning + PDF viewer + halaman publik)
- [x] Role System & User Management — custom roles + permission matrix + `/settings/users` + `/settings/roles` + halaman undangan publik + 3 jalur aktivasi + **sidebar filtering + 10 module guards (selesai)**
- [x] **Modul Akun Phase 1** — `public.profiles` schema + migrasi `profile_id` ke 4 tabel transaksi (invoices, orders, donations, event_registrations). TypeScript 0 errors. Tenant existing `pc-ikpm-jogjakarta` sudah dimigrasikan manual.
- [x] **Modul Akun Phase 2** — `resolveIdentity()` helper + update `checkoutAction`. TypeScript 0 errors.
- [x] **Modul Akun Phase 3** — API routes selesai (front-end ditunda sampai website dibangun). 3 endpoints: register, profil (GET/PATCH/DELETE), transaksi (GET). TypeScript 0 errors.
- [x] **Modul Akun Phase 4** — Dashboard admin `/akun` — list page + detail page + link/unlink ke anggota IKPM. TypeScript 0 errors.
- [x] **Front-end Publik** — PublicLayout (header+footer switcher), `/post` archive + detail, 6 PostCard variants, PostsSection (5 designs), PostsSectionTitle, search API, login/register pages, `/settings/website` dengan header/footer design picker. TypeScript 0 errors.
- [x] **ProductCard** — 3 variant (grid, list, ringkas) + `lib/product-card-templates.ts`. Support harga mitra + badge Mitra + nama usaha. TypeScript 0 errors.
- [x] **ProductsSection** — 3 design (Grid 4 kolom, Showcase 1+4, Carousel). Fetch layer: JOIN mitras aktif + business name + priceMin/priceMax untuk variable product. Terdaftar di page-templates + landing-template + section-editors + section-wireframes. TypeScript 0 errors.
- [x] **Produk Variasi V1–V6+V9** — schema (product_type, attribute_groups, product_variations), DDL, AttributeGroupEditor, VariationTable, saveVariationsAction, generateVariationsAction (cartesian product), ProductCardData (priceMin/priceMax), edit page load variations. TypeScript 0 errors.
- [x] **Produk Variasi V7** — halaman detail publik variasi picker (`ProductDetailClient`). TypeScript 0 errors.
- [~] **Produk Variasi V8** — validasi stok server-side saat add to cart. **DITUNDA**.
- [~] **ProductCard Phase 3 Mitra** — integrasi fetch publik (JOIN mitras) + order commission snapshot + filter seller_type admin. **DITUNDA**.
- [x] **Model Harga Produk (diganti 2026-10-09)** — `price` = Harga Dasar/MODAL (tidak pernah tampil ke pembeli), `public_price` = harga jual semua orang (wajib), `member_price` = Harga Anggota (+ flag `member_price_tenant_only`: khusus anggota tenant ini atau semua anggota IKPM). Variasi: per field kosong → ikut produk induk. Satu fungsi aturan harga (`packages/db/src/helpers/product-price.ts`) dipakai tampilan + checkout. Kode selesai, **migration `0069` wajib di VPS**, belum dites browser. Detail: `docs/arsitektur-product.md` § "Model Harga Baru". Produk mitra, laporan laba, stok variasi: belum.
- [x] **Halaman publik `/produk`** — archive + filter kategori + search + pagination. URL `/produk` (bukan `/toko` — hindari konflik dashboard). TypeScript 0 errors. + **Registry Desain Kartu Arsip** (setting bernomor "Desain 1/2/..." di `/toko/pengaturan`, pola sama Donasi § 14m — 3 titik: arsip, kategori, "Produk Lainnya") + **Coupling ke landing "Grid Produk"** (satu sumber kebenaran, plus fix mobile slider yang sebelumnya tidak ada + fix picker Design Layout `ProductsEditor`) — `docs/arsitektur-product.md`
- [x] **Halaman publik `/produk/kategori/{slug}`** — arsip per kategori + breadcrumb + SEO. TypeScript 0 errors.
- [x] **Halaman publik `/produk/{slug}`** — detail produk: gallery + variasi picker + add to cart via `addToCartAction` + produk terkait. TypeScript 0 errors.
- [x] **EventCard + EventsSection** — 3 card variant (grid/list/ringkas) + 3 section design + integrasi landing-template + section-editors. Archive `/{slug}/agenda` + detail `/{slug}/agenda/{slug}` ✅. TypeScript 0 errors. + **Registry Desain Kartu Arsip** (setting bernomor "Desain 1/2/..." di `/app/{slug}/event/pengaturan` — halaman baru, pola sama Donasi § 14m) + **Coupling ke landing "Grid Event"** (satu sumber kebenaran, mobile tetap list sesuai keputusan user, plus fix picker Design Layout `EventsEditor`) — `docs/arsitektur-event.md`, migration `0031_settings_group_event.sql` wajib jalan di VPS dulu
- [x] **CampaignCard + CampaignsSection** — 3 variant (grid/list/ringkas), 3 design (Grid/Unggulan/Daftar), fetch layer filter tipe+kategori, terdaftar di landing page + section-editor. TypeScript 0 errors.
- [x] **Halaman publik `/campaign`** — arsip donasi dengan filter tipe (donasi/zakat/wakaf/qurban) + kategori. URL `/campaign` (bukan `/donasi` — hindari konflik dashboard). TypeScript 0 errors.
- [x] **Halaman publik `/campaign/{slug}`** — detail campaign + form donasi: donasi reguler (nominal chips + custom) dan qurban (hewan cards = variasi), keduanya → `addToCartAction`. Atas nama qurban di `notes`. TypeScript 0 errors.
- [x] **Donasi/Qurban perencanaan lengkap** — arsitektur donasi rutin (Section 12 R1–R7) + front-end section (Section 11b). Docs di `docs/arsitektur-donasi.md`.
- [~] **Donasi Rutin** — perencanaan selesai, implementasi belum. **DITUNDA** (Phase R).
- [x] **Image System** — Phase A (variant system Sharp + 6 WebP variants + cron cleanup) + Phase B (metadata UI autosave panel) + Phase C (alt/title/caption di semua front-end post) SELESAI. Arsitektur lengkap di `docs/arsitektur-image.md`.
- [x] **Image System Phase D — Autocrop + Variant Baru**: `square-large` (800×800); module-aware generation; `position:"attention"` (libvips smart crop); manual crop editor UI (`react-image-crop`) + `crop_data` kolom + `/api/media/[id]/recrop`. Phase D3 (2026-07-21): guard upscale — variant dilewati kalau sumber lebih kecil dari target, cegah logo/favicon dipaksa jadi ukuran konten. ✅ SELESAI.
- [ ] **Image System Phase E — Upload Pipeline Refactor**: client-side compress (Canvas API), `processImage()` hanya generate variant yang dibutuhkan, cap `original` 1600px untuk module `akun`, HEIC/HEIF support. Rencana lengkap: **`docs/arsitektur-upload-pipeline.md`**.
- [x] **View Counter** — DDL + Drizzle schema + `lib/view-counter.ts` + integrasi post detail + kolom admin. Arsitektur lengkap di `docs/arsitektur-views-count.md`.
- [x] **Widget Area System** — `default-sidebar` live di post archive + detail. DnD builder di `/website/pengaturan`. Arsitektur di `docs/arsitektur-sidebar.md`.
- [x] **Single post header refactor** — urutan: Kategori → Judul → Meta date (tz-aware: WIB/WITA/WIT) → Author (Gravatar + nama + "Tim Redaksi").
- [x] **SEO Fix + Related Posts** — Bug `og:type` tidak dirender + Twitter images format salah di `lib/seo.ts`. Related Posts (5 post, fallback: tag → kategori → global, label "Konten Terkait" / "Konten Lain") di halaman post detail. Rencana: **`docs/arsitektur-seo.md`**.
- [x] **Login Universal Phase 1** — SELESAI. Login, register (2-jalur: IKPM vs publik + stambuk lookup + auto-link member), forgot-password, reset-password, dashboard `/akun`. Schema `whatsapp` di `public.profiles`. TypeScript 0 errors.
- [x] **Login Universal Phase 2** — SELESAI. Self-service profile completion wizard anggota IKPM (`/akun/lengkapi`). API routes `member-data` + `member-contact`. Banner kelengkapan data di dashboard `/akun`. Legal singleton pages (terms/privacy). TypeScript 0 errors.
- [x] **Gallery System Phase 1–3** — `<Gallery>`, `<GalleryGrid>`, `<GalleryLightbox>`, `<GalleryPicker>`, `GalleryBlock` Tiptap, kolom `gallery` JSONB di Event + Campaign, Landing section pakai `<Gallery>`. TypeScript 0 errors. Arsitektur di `docs/arsitektur-gallery.md`. Phase 4 (masonry + carousel) belum.
- [x] **Public Link Picker** — `lib/public-url-registry.ts` + `/api/ref/public-links` + `components/ui/public-link-picker.tsx` + integrasi nav-menu builder (`website-settings-client.tsx`). Sisa: field CTA di section editor belum semua pakai `<PublicLinkPicker>`.
- [ ] Add-on Marketplace UI (settings + install flow)
- [ ] Docker deployment
- [x] **Migrasi URL Admin** — admin dashboard pindah dari `/{slug}/*` ke `/app/{slug}/*`. Redirect 301 dari URL lama. Front-end publik tidak berubah. Rencana lama (`docs/rencana-migrasi-url.md`) sudah dihapus (2026-08-25) — riwayat lengkap ada di lesson `[2025-05] Migrasi URL Admin — Lessons Learned` di bawah.
- [x] **Admin-on-Custom-Domain** — menggantikan rencana lama "Fase 5 subdomain admin" (`admin.{customdomain}`, tidak pernah dieksekusi, kontradiktif dengan pendekatan SSL yang berjalan). Solusi final: path-based (`{custom-domain}/admin/*`). Detail: `docs/arsitektur-domain.md` § 7.

## Arsitektur Media Library

### Konsep
Media Library adalah modul **tersendiri** — bukan bagian dari Website atau modul lain.
Semua modul yang butuh file/gambar menggunakan infrastruktur yang sama.

**Route:** `/{slug}/media` (bukan `/{slug}/website/media`)

### Dipakai oleh semua modul
| Modul | Kegunaan |
|-------|----------|
| Website | Featured image posts/pages, konten block editor |
| Toko | Foto produk (multiple images) |
| Surat | Lampiran PDF/dokumen, TTD digital |
| Anggota | Foto profil anggota |
| Settings | Logo, favicon, gambar QRIS |

### Storage: MinIO (self-hosted di VPS)
- **Bucket per tenant:** `tenant-{slug}`
- **Path struktur:** `/{module}/{year}/{month}/{filename}`

```
Contoh:
/website/2025/04/artikel-foto.jpg
/members/2025/04/foto-profil.jpg
/letters/2025/04/ttd-direktur.png
/shop/2025/04/produk-baju.jpg
/general/2025/04/logo-org.png
```

### Permission per role
| Role | Upload | Lihat | Hapus |
|------|--------|-------|-------|
| owner/admin | ✓ | ✓ | ✓ |
| editor | ✓ | ✓ | ✗ |
| viewer | ✗ | ✓ | ✗ |

### Schema DB — `tenant_{slug}.media`
Tabel sudah ada. Kolom yang sudah ada:
```
id, filename, original_name, mime_type, size, path, alt_text, uploaded_by, created_at
```

Kolom yang ditambah (via `create-tenant-schema.ts` untuk tenant baru):
```
module   TEXT    — 'website'|'members'|'letters'|'shop'|'general'
is_used  BOOLEAN DEFAULT false — untuk cleanup orphan files nanti
```

**Tenant existing** perlu migration terpisah jika kolom ini diperlukan.

### Sidebar Navigation
Media Library masuk ke sidebar utama, posisi setelah Anggota:
```
Dashboard
Anggota
Media       ← ditambahkan
Website
Surat
Keuangan
Toko
Pengaturan
```

### Settings Contact — TIDAK pakai helper tables
Helper tables (`contacts`, `addresses`, `social_medias`) dipakai untuk **member** dan **member_business** — entity yang queryable dengan FK. Data kontak organisasi adalah **konfigurasi** (satu record, bukan entitas relasional) → disimpan di `settings` JSONB:
```
key="contact_email"    group="contact"  value="ikpm@gmail.com"
key="contact_phone"    group="contact"  value="0274-123456"
key="contact_address"  group="contact"  value={detail, provinceId, regencyId, ...}
key="socials"          group="contact"  value={instagram, facebook, youtube, website, ...}
```

## Arsitektur Settings
- SATU halaman settings terpusat: `/{slug}/settings`
- TIDAK ada settings tersebar di masing-masing modul
- Semua konfigurasi tenant ada di sini

### Route Structure
```
app/(dashboard)/[tenant]/settings/
├── layout.tsx              → settings shell: sidebar nav kiri + slot konten kanan
├── page.tsx                → redirect ke /settings/general
├── general/page.tsx        → Umum
├── domain/page.tsx         → Domain & Routing
├── contact/page.tsx        → Kontak & Sosial Media
├── payment/page.tsx        → Pembayaran (rekening + QRIS + gateway)
├── display/page.tsx        → Tampilan
├── email/page.tsx          → Email / SMTP
├── notifications/page.tsx  → Notifikasi
├── website/page.tsx        → Website (skip — butuh modul Website selesai dulu)
└── navigation/page.tsx     → Navigasi (skip — butuh drag-drop builder)
```

### Sections dalam /settings

```
├── Umum (general)
│   ├── Nama organisasi, tagline
│   ├── Logo URL (upload MinIO — skip dulu, isi URL manual)
│   ├── Favicon URL
│   ├── Timezone (combobox)
│   ├── Bahasa default (combobox: id / en)
│   └── Currency (default IDR)
│
├── Domain (/settings/domain)         ← BARU
│   ├── Default URL (read-only): app.jalakarta.com/{slug}
│   ├── Subdomain jalakarta: [input].jalakarta.com
│   ├── Custom Domain: input domain + status badge
│   │   ├── Status: none | pending | active | failed
│   │   ├── Instruksi DNS: "Tambahkan A record: {domain} → {IP_VPS}"
│   │   └── Tombol "Verifikasi DNS"
│   └── Catatan: Fase 2 & 3 aktif saat Front-end diimplementasikan
│
├── Kontak & Sosial Media (/settings/contact)
│   ├── Email organisasi
│   ├── Telepon organisasi
│   ├── Alamat (WilayahSelect — sama seperti di wizard member)
│   ├── Instagram, Facebook, YouTube, TikTok, LinkedIn
│   └── Website resmi organisasi
│       └── CATATAN: field "website" di sini = URL eksternal org (bukan jalakarta)
│           Domain jalakarta dikelola di /settings/domain
│
├── Pembayaran (/settings/payment)
│   ├── Rekening Bank (dynamic list: add/edit/remove)
│   │   └── Per rekening: bankName, accountNumber, accountName, categories[]
│   ├── QRIS (dynamic list: add/edit/remove)
│   │   ├── Mode static: upload gambar imageUrl
│   │   └── Mode dynamic: paste EMV payload → QR di-generate server-side
│   └── Gateway Config (tab per gateway)
│       ├── Midtrans: server key, client key, sandbox toggle
│       ├── Xendit: API key
│       └── iPaymu: VA number, API key
│
├── Tampilan (/settings/display)
│   ├── Primary color (color picker)
│   ├── Font (combobox)
│   └── Footer text
│
├── Email/SMTP (/settings/email)
│   ├── Host, port, username, password
│   ├── From name, from email
│   └── Tombol "Kirim Test Email"
│
├── Notifikasi (/settings/notifications)
│   ├── Email: anggota baru, pembayaran masuk, pembayaran dikonfirmasi
│   └── WhatsApp (tampil jika add-on WA aktif, CTA upgrade jika tidak)
│
├── Website (/settings/website)        ← SKIP — tunggu modul Website selesai
│   ├── Homepage layout
│   ├── Post per halaman
│   └── Kode analitik (GA, GTM, Meta Pixel)
│
└── Navigasi (/settings/navigation)   ← SKIP — tunggu drag-drop builder
    ├── Menu header
    └── Menu footer
```

### Urutan Eksekusi Settings
```
Step 1 — DB Helper: packages/db/src/helpers/settings.ts
          getSettings(tenantDb, group)
          getSetting(tenantDb, key, group)
          upsertSetting(tenantDb, key, group, value)

Step 2 — Settings Shell: layout.tsx + page.tsx (redirect)

Step 3 — /settings/general

Step 4 — /settings/domain
          (UI lengkap, verifikasi DNS background job — implementasi saat Front-end)

Step 5 — /settings/contact
          (WilayahSelect untuk alamat org, socials JSONB)

Step 6 — /settings/payment
          Step 6a: Rekening Bank (dynamic list)
          Step 6b: QRIS (static dulu, dynamic EMV nanti)
          Step 6c: Gateway Config

Step 7 — /settings/display

Step 8 — /settings/email

Step 9 — /settings/notifications
```

### Server Actions (settings/actions.ts)
```typescript
saveGeneralSettingsAction()
saveDomainSettingsAction()        // simpan custom_domain ke tenants table (bukan settings)
saveContactSettingsAction()
savePaymentAccountsAction()       // rekening bank array
saveQrisAccountsAction()          // QRIS array
saveGatewayConfigAction()         // midtrans / xendit / ipaymu
saveDisplaySettingsAction()
saveSmtpConfigAction()
saveNotificationSettingsAction()
```

### Storage Settings di DB
Semua pakai `tenant_{slug}.settings` (key/group/value JSONB), kecuali domain yang langsung ke `public.tenants`:
```
key="site_name"       group="general"   value="IKPM Yogyakarta"
key="tagline"         group="general"   value="Satu Hati, Satu Langkah"
key="logo_url"        group="general"   value="https://..."
key="timezone"        group="general"   value="Asia/Jakarta"
key="contact_email"   group="contact"   value="ikpm@gmail.com"
key="contact_phone"   group="contact"   value="0274-123456"
key="contact_address" group="contact"   value={detail, provinceId, regencyId, districtId, villageId}
key="socials"         group="contact"   value={instagram, facebook, youtube, tiktok, website}
key="bank_accounts"   group="payment"   value=[{id, bankName, accountNumber, accountName, categories}]
key="qris_accounts"   group="payment"   value=[{id, name, imageUrl, categories, isDynamic, emvPayload}]
key="midtrans"        group="payment"   value={serverKey, clientKey, isSandbox}
key="xendit"          group="payment"   value={apiKey}
key="ipaymu"          group="payment"   value={va, apiKey}
key="smtp_config"     group="email"     value={host, port, user, password, fromName, fromEmail}
key="primary_color"   group="display"   value="#2563eb"
key="font"            group="display"   value="Inter"
key="footer_text"     group="display"   value="© 2025 IKPM Yogyakarta"
```

Domain settings disimpan langsung ke `public.tenants` (bukan `settings` table):
```
tenants.subdomain              → "ikpm" (untuk ikpm.jalakarta.com)
tenants.custom_domain          → "ikpm.or.id"
tenants.custom_domain_status   → "pending" | "active" | "failed"
```

### Kategori Rekening & QRIS
Rekening bank dan QRIS punya field `categories` (array) untuk menentukan di modul mana mereka
ditampilkan. Sistem: specific match → fallback ke `general`.

**Kategori yang tersedia:**
| Value | Label | Tampil di |
|-------|-------|-----------|
| `general` | Umum | Semua modul (fallback/catch-all) |
| `toko` | Toko | Checkout modul Toko |
| `donasi` | Donasi | Modul Donasi/Infaq |

Satu rekening/QRIS bisa punya multiple kategori, misal `["toko", "donasi"]`.
Jika modul butuh rekening "toko" tapi tidak ada → fallback ke rekening `["general"]`.

### Struktur Data Rekening Bank (JSONB)
```json
{
  "id": "bank-abc123",
  "bankName": "BCA",
  "accountNumber": "1234567890",
  "accountName": "IKPM Yogyakarta",
  "categories": ["general"]
}
```

### Struktur Data QRIS (JSONB)
Diadaptasi dari blueprint Bantuanku (`03-qris-autonominal-blueprint.md`):
```json
{
  "id": "qris-abc123",
  "name": "IKPM Jogja",
  "nmid": "0000123456789",
  "imageUrl": "https://minio.../qris-static.png",
  "categories": ["general"],

  "emvPayload": "00020101021126...",
  "merchantName": "IKPM YOGYAKARTA",
  "merchantCity": "YOGYAKARTA",
  "isDynamic": false
}
```

**Mode QRIS:**
- `isDynamic: false` / `emvPayload` kosong → tampilkan gambar static dari `imageUrl`
- `isDynamic: true` + `emvPayload` ada → generate QR per-transaksi dengan nominal terkunci

**Cara dynamic nominal bekerja** (dari blueprint Bantuanku):
1. Parse EMV TLV payload dari admin settings
2. Ubah Tag 01: `"11"` (static) → `"12"` (dynamic) — KRITIS agar nominal terkunci
3. Inject Tag 54 = `totalAmount + uniqueCode` (nominal terkunci)
4. Inject Tag 62.05 = nomor transaksi (referensi)
5. Hitung ulang CRC16-CCITT
6. Generate QR image sebagai SVG — server-side via `qrcode` package
- Admin juga bisa decode gambar QRIS upload → auto-extract EMV payload via jsQR

### Storage Settings di DB
Semua pakai tabel `settings` yang sudah ada (key, group, value JSONB):
```
key="site_name",     group="general",  value="IKPM Jogja"
key="bank_accounts", group="payment",  value=[{bankName:"BCA", accountNumber:"1234", categories:["general"]}]
key="qris_accounts", group="payment",  value=[{name:"IKPM", nmid:"...", categories:["general"], isDynamic:false}]
key="smtp_config",   group="email",    value={host:"...", port:587, ...}
key="primary_color", group="display",  value="#2563eb"
```

## Arsitektur Modul Donasi / Infaq
> Detail lengkap: **`docs/arsitektur-donasi.md`**

**PENTING — Alur donasi publik sepenuhnya via cart universal (invoice_items), BUKAN tabel `donations`.**
Tabel `donations` adalah legacy — hanya berisi data historis sebelum migrasi ke cart universal.

- **Alur publik saat ini**: `addToCartAction(itemType:"donation")` → `checkoutAction` → `invoices` + `invoice_items`
- **Konfirmasi**: admin konfirmasi invoice → update `invoices.status = "paid"` → `campaign.collected_amount` naik
- **Anon di cart**: `notes = "Anonim"` → tersimpan di `invoice_items.description`
- **Dua sumber donor list** (wajib gabungkan keduanya): tabel `donations` (legacy) + `invoice_items` WHERE `itemType='donation' AND itemId=campaignId AND invoices.status='paid'`
- Kategori: umum / infaq / sedekah / wakaf / zakat / iuran — dipilih per campaign
- Halaman publik: `/(public)/[tenant]/campaign/[slug]` (bukan `/donasi/[slug]`)

## Visi Super-App & Arsitektur Platform

### Konsep Utama
jalakarta adalah super-app untuk organisasi — bukan satu aplikasi monolitik, melainkan **ekosistem modular** di mana organisasi memilih fitur sesuai kebutuhan.

### Modul vs Add-on — Perbedaan Kunci
| | Modul | Add-on |
|---|---|---|
| Fungsi | Fitur utama aplikasi | Ekstensi/integrasi opsional |
| Contoh | Anggota, Website, Toko | WhatsApp, Midtrans, Google Analytics |
| Akses | Ditentukan oleh Package | Install + konfigurasi mandiri |
| Harga | Termasuk dalam Package | Berlangganan terpisah |
| DB | Tabel di tenant schema | `tenant_addon_installations` |
| Catalog | `public.modules` | `public.addons` |

### Package — Bundle Modul + Add-on
Organisasi membeli **Package** yang berisi bundel modul + add-on tertentu.
Package dikelola di `public.tenant_plans` dengan field `features` JSONB:
```json
{
  "modules": ["settings", "anggota", "website"],
  "addons": ["google-analytics"]
}
```

**Tiga Package saat ini (seeded di migration 0004):**
| Package | Harga | Modul | Add-on |
|---------|-------|-------|--------|
| Starter | Rp 0 | settings, anggota | - |
| Standar | Rp 199.000/bln | settings, anggota, website, surat | google-analytics |
| Pro | Rp 499.000/bln | semua modul | google-analytics, meta-pixel, midtrans, xendit, ipaymu, whatsapp-starter, qris-dynamic |

**Logika akses modul di aplikasi:**
- Cek `tenant.plan_id` → ambil `tenant_plans.features.modules`
- Jika slug modul tidak ada di list → tampilkan "coming soon" / blokir
- Add-on tambahan bisa dibeli terpisah di luar package

### Empat Domain dalam Ekosistem Jalakarta

```
1. jalakarta.com               → website/landing page platform Jalakarta itu sendiri
                                  Status: BELUM DIBANGUN

2. platform.jalakarta.com      → admin platform (hanya tim Jalakarta, bukan pengurus tenant)
                                  Fitur: kelola tenant, modul, add-on, backbone IKPM, cabang resmi
                                  Login: /platform/login → JWT terpisah
                                  Status: ✅ SELESAI (+ buat owner pertama tenant)

3. jalakarta.com/app/{slug}/*  → dashboard admin tenant (pengurus IKPM Cabang/Forum/Angkatan)
                                  Status: ✅ SELESAI

4. jalakarta.com/{slug}/*      → front-end publik tenant (anggota IKPM + masyarakat umum)
   atau {custom-domain}/*        Status: ✅ SELESAI
```

**Registrasi tenant: ajukan lalu disetujui (ADR-0016)** — tidak ada tenant yang aktif tanpa persetujuan platform admin.
URL `/register` sudah dinonaktifkan (`REGISTRATION_OPEN = false` di `(auth)/register/page.tsx`).

### Tiga Level User dalam Sistem

**Level 1 — Platform Users** (`public.platform_users`)
Tim internal Jalakarta — bukan pengurus IKPM.
- Role: `owner | admin | staff`
- Login di: `/platform/login` — path-based, jalan sama persis dari `jalakarta.com/platform/login`
  maupun `platform.jalakarta.com/platform/login` (subdomain cuma wildcard DNS, bukan routing
  terpisah — lihat `docs/arsitektur-domain.md` § 2). JWT terpisah (`lib/platform-auth.ts`)
- Bisa: buat/kelola tenant, aktifkan add-on, kelola user platform

**Level 2 — Tenant Users** (`tenant_{slug}.users`)
Pengurus organisasi yang mengelola tenant masing-masing.
- Role: `owner | ketua | sekretaris | bendahara | custom`
- Login di: `jalakarta.com/app/login` — via Better Auth
- WAJIB punya record di `public.members` (`tenant.users.member_id` tidak boleh NULL)

**Level 3 — End Users** (`public.members` dan `public.profiles`)
Anggota IKPM dan masyarakat umum pengguna layanan tenant.
- Anggota IKPM (`public.members`): login di front-end tenant
- Akun Publik (`public.profiles`): daftar sendiri, akses lebih terbatas
- Login di: `jalakarta.com/{slug}/login`

**Aturan yang tidak boleh dilanggar:**
- Platform users ≠ tenant users — dua sistem auth terpisah (JWT vs Better Auth)
- Pengurus wajib juga anggota IKPM; satu-satunya pengecualian `member_id` kosong adalah **staf** (ADR-0010)
- Platform admin tidak bisa login ke dashboard tenant (dan sebaliknya)

### Modul Catalog (seeded di migration 0004)
```
public.modules
├── settings   → active (wajib di semua package)
├── anggota    → active
├── website    → coming_soon
├── surat      → coming_soon
├── keuangan   → coming_soon
├── toko       → coming_soon
└── donasi     → coming_soon
```

## Arsitektur Backbone IKPM
> Detail lengkap arsitektur, tiga tipe tenant, keanggotaan, forum registration: **`docs/arsitektur-backbone-ikpm.md`**

### Konsep Backbone
Backbone IKPM adalah layer data acuan statis yang menjadi pondasi federasi anggota lintas tenant.
Berbeda dari tenant operasional, backbone adalah **master data PP IKPM** yang tidak berubah:
- Daftar resmi 136 PC IKPM (dari struktur resmi PP IKPM)
- Identitas tunggal anggota (satu `public.members` per orang)
- Primary cabang tiap anggota (editable, menentukan keanggotaan otomatis)

### Tiga Tipe Tenant + Schema
```
tenant_type: "cabang" | "marhalah" | "forum"
```

| Tipe | Keanggotaan | Auto-populate |
|------|-------------|--------------|
| Cabang | Otomatis jika `primary_cabang_ref_id` cocok | Ya (saat link ke ref_cabang) |
| Marhalah | Otomatis jika `graduation_year` + `graduation_period` cocok | Ya (saat buat tenant) |
| Forum | Manual / opt-in | Tidak |

Kolom baru di `public.tenants` (migration 0018):
- `tenant_type TEXT` — cabang/marhalah/forum
- `marhalah_year INT` — hanya untuk tipe marhalah
- `marhalah_period TEXT` — "awal" / "akhir" (hanya untuk angkatan 1999)
- `parent_tenant_id UUID` — induk cabang untuk forum/marhalah (opsional)

Kolom baru di `public.tenant_memberships` (migration 0018):
- `membership_type TEXT` — "cabang" / "marhalah" / "forum"
- `registered_via` — enum lebih lengkap: `admin | self | import | invite | auto_marhalah | auto_cabang`
- `forum_status TEXT` — pending/approved/rejected/expired (untuk forum berbayar)
- `approved_at`, `expires_at` — lifecycle forum membership

### Tabel Referensi PC IKPM Resmi (`public.ref_ikpm_cabang`)
Migration 0019. 136 cabang resmi PP IKPM seeded saat setup.

```typescript
ref_ikpm_cabang: { id, nama, nama_pendek, kode, kota, provinsi, is_active }
```

**Kolom FK:**
- `public.tenants.ref_cabang_id` → link tenant cabang ke data resmi PP IKPM
- `public.members.primary_cabang_ref_id` → cabang utama anggota (editable)

**Alur auto-populate:**
1. Platform admin buat tenant cabang → pilih PC IKPM resmi dari dropdown
2. `createTenantAction` auto-insert `tenant_memberships` untuk semua anggota yang `primary_cabang_ref_id` = cabang tersebut
3. Anggota update `primary_cabang_ref_id` di `/akun/lengkapi` → auto-join `tenant_memberships`
4. Register di tenant cabang → `primary_cabang_ref_id` diset ke cabang tersebut

### Platform Admin Backbone UI
```
/platform/cabang       → CRUD daftar PC IKPM resmi (136 cabang)
/platform/tenants      → list tenant + filter tipe (Cabang/Marhalah/Forum) + tombol Tambah
/platform/tenants/new  → form buat tenant: pilih tipe → form dinamis per tipe
/platform/tenants/[slug] → detail tenant + link ke cabang resmi + buat owner pertama
```

### API Backbone
```
GET /api/ref/ikpm-cabang?search=&limit= → dropdown autocomplete 136 cabang
```

### Buat Owner Pertama dari Platform Admin
Setelah buat tenant, platform admin langsung bisa buat akun owner pertama tanpa masuk ke dashboard tenant.
Tersedia di `/platform/tenants/[slug]` — muncul banner kuning "Belum Ada Pengurus" jika `tenant.users` kosong.

**`createFirstOwnerAction`** di `platform/actions.ts`:
- Input: nama, email, password
- Jika email sudah di Better Auth: link ke member yang ada
- Jika email baru: `signUpEmail` → `INSERT members` → `INSERT tenant.users (role=owner)`
- Rollback: jika `INSERT members` gagal → hapus Better Auth account (cegah orphan)
- Setelah berhasil: banner hijau + instruksi login `jalakarta.com/app/login`

## Arsitektur Add-on System

### Konsep
- Organisasi berlangganan add-on secara opsional — tidak semua butuh semua fitur
- Ada yang gratis (payment gateway, analytics) dan berbayar (WhatsApp, QRIS Dynamic)
- Pengiriman dibatasi per quota/bulan untuk add-on berbayar

### Schema (public)
```
addons                      → katalog semua add-on tersedia (dikelola jalakarta)
tenant_addon_installations  → tenant mana install add-on apa + config + quota
addon_usage                 → tracking penggunaan per bulan per tenant per add-on
```

### Katalog Add-on (seeded di migration 0003)
| Slug | Nama | Tier | Harga |
|------|------|------|-------|
| `whatsapp-starter` | WhatsApp Starter | Paid | 49k/bln (200 msg) |
| `whatsapp-pro` | WhatsApp Pro | Paid | 129k/bln (1.000 msg) |
| `whatsapp-unlimited` | WhatsApp Unlimited | Paid | 299k/bln (∞) |
| `midtrans` | Midtrans Gateway | Free | - |
| `xendit` | Xendit Gateway | Free | - |
| `ipaymu` | iPaymu Gateway | Free | - |
| `qris-dynamic` | QRIS Dynamic Nominal | Paid | 29k/bln |
| `google-analytics` | Google Analytics | Free | - |
| `meta-pixel` | Meta Pixel | Free | - |
| `webhook-out` | Webhook Out | Free | coming soon |

### WhatsApp Gateway — Arsitektur
> Arsitektur lengkap (notifikasi, template, OTP, peta event): **`docs/arsitektur-whatsapp.md`**
> Infrastruktur, deployment, Docker, Nginx, self-hosted VPS: **`docs/arsitektur-gowa-deployment.md`**

- Library: [go-whatsapp-web-multidevice](https://github.com/aldinokemal/go-whatsapp-web-multidevice) (GOWA)
- **Hosting: Self-hosted di VPS jalakarta** (72.61.215.7) — Docker service port 3002. Sumopod menutup layanan 2026-06-30.
- Satu instance GOWA untuk semua tenant — dipisahkan via `device_id = slug` unik per tenant
- Tenant self-service: scan QR di `/app/{slug}/settings/notifications` → nomor WA terdaftar
- Platform env: `WHATSAPP_SERVICE_URL=https://gowa.jalakarta.com`, `WHATSAPP_API_USER`, `WHATSAPP_API_PASS`
- Helper utama: `lib/whatsapp.ts` — `sendWaNotification()` + `toE164()`; **fire-and-forget** (`void`)
- Template: `lib/wa-templates.ts` — 15+ template per event, di kode bukan di DB
- Config per tenant di `tenant_{slug}.settings` (group="notif", key="whatsapp_config"):
  ```json
  { "device_id": "pc-ikpm-jogjakarta", "phone_number": "628xxx", "verified": true,
    "notifications": { "payment_submitted": true, "payment_confirmed": true, ... } }
  ```
- 7 fase implementasi, lihat `docs/arsitektur-whatsapp.md` § 12 — **Fase 1+2 SELESAI** + **Fase 7 (OTP) SELESAI** + **Fase 3 (Billing) SELESAI (2026-07-13)**. **Fase 4–6 belum** (fulfillment, event, surat).
- **Teks notifikasi WA sekarang editable per tenant** — default seed di `lib/wa-templates.ts` (`WA_TEMPLATE_DEFAULTS`, sintaks `{{var}}` string-replace, bukan eval JS), override tersimpan di `tenant.settings` (group="notif", key="wa_message_templates"). Resolusi custom→default via `resolveWaTemplateText()` di `lib/wa-notify.ts`. UI: tombol "Edit Teks" per notifikasi di `/settings/notifications` → `WhatsAppSetupClient` → `saveWaTemplateAction`/`resetWaTemplateAction`.
- **OTP via WA (Fase 7)**: `public.otp_tokens` table + `/api/akun/send-otp` + `/api/akun/verify-otp` + `/api/wa/available`. Register form + forgot-password sudah terintegrasi. Toggle OTP ada di dashboard WA settings. Migration: `0016_otp_tokens.sql`.
- ⚠️ Implementasi menyimpang dari desain: config WA tersimpan di `tenant.settings` (bukan `tenant_addon_installations`), **tidak ada quota enforcement / addon billing check** sama sekali — lihat `docs/arsitektur-whatsapp.md` § 16 untuk detail gap dan cara menutupnya.
- **GOWA API Endpoints (versi `latest`, confirmed 2026-07-02)** — lihat `docs/arsitektur-whatsapp.md` § 2.4:
  - Create device: `POST /devices` + JSON body `{device_id}` — return 500 jika sudah ada (normal, lanjutkan)
  - QR: `GET /app/login` + header `X-Device-Id: {slug}`
  - Status: `GET /app/devices` + `X-Device-Id` → cek `results[].jid != ""`
  - Send: `POST /send/message` + `X-Device-Id` (endpoint sama dari versi lama)
  - Logout: `GET /app/logout` + `X-Device-Id`

### Quota Enforcement
Sebelum kirim notifikasi WA:
1. Cek `tenant_addon_installations.status = active`
2. Cek `addon_usage.count < quota_monthly` (bulan berjalan)
3. OK → kirim → `UPDATE addon_usage SET count = count + 1`
4. Over quota → tolak + tampilkan pesan upgrade

### Cara Tambah Add-on Baru
1. Insert row baru di tabel `addons` (via migration atau platform admin)
2. Tambah handler di `apps/web/app/api/addons/[slug]/` untuk konfigurasi spesifik
3. Tambah trigger di event yang relevan (misal: `onPaymentConfirmed` → kirim WA)

## Arsitektur Universal Payments & Disbursements
> Detail lengkap: **`docs/arsitektur-keuangan.md`**

Semua uang masuk melalui tabel `payments` (source_type polymorphic: order/donation/event_registration/manual).
Semua uang keluar melalui tabel `disbursements` (2-level approval: draft→approved→paid).
Konfirmasi → auto-generate journal entry double-entry. Nomor: `620-PAY/DIS/JNL-YYYYMM-NNNNN`.

### Kategori Rekening & QRIS untuk Modul
Rekening bank dan QRIS punya field `categories` di settings JSONB:
- `general` → fallback/catch-all semua modul
- `toko` → checkout Toko
- `donasi` → Modul Donasi/Infaq
Logika: cari yang spesifik dulu → fallback ke `general`.

## Technical Debt
- **[SELESAI 2026-10-30 — DEPLOYED + TERVERIFIKASI di VPS (curl 404 ×3, log error kosong)] Postgres error "relation tenant_X.settings does not exist" dari trafik bot** — root cause: guard di layout tidak melindungi `generateMetadata`/page (render paralel). Fix: `lib/tenant-active.ts` `isActiveTenant()`; lihat `docs/lessons-learned.md` [2026-10-30]. Teks investigasi lama di bawah dipertahankan sebagai riwayat.
  **[BARU 2026-09-13] Postgres error "relation tenant_X.settings does not exist" di log produksi dari trafik bot/scanner** —
  ditemukan saat verifikasi deploy pasca audit keamanan: PM2 error log menunjukkan slug aneh
  (mis. `ppatk-luncurkan-skenario-penilaian-risiko-hingga-2021`) yang **dikonfirmasi TIDAK PERNAH
  ada** di `public.tenants` (`SELECT ... WHERE slug ILIKE ...` → 0 rows) — murni bot/scanner hit
  path `/{slug-acak}/...` langsung, memanfaatkan Next.js dynamic route `[tenant]` yang menerima
  string apa saja. `apps/web/app/(public)/[tenant]/layout.tsx` SUDAH punya guard yang benar (cek
  `tenants` exists + `notFound()` SEBELUM `createTenantDb(slug)`, baris ~18 & ~64) — tapi error
  masih muncul, jadi kemungkinan ada `page.tsx` LAIN di bawah `(public)/[tenant]/**` yang panggil
  `createTenantDb`/query tenant schema tanpa guard yang sama. Bukan kebocoran data (cuma Postgres
  error di log, tidak ada info terekspos ke pengunjung), bukan dari perubahan sesi 2026-09-13.
  **Belum diinvestigasi lebih lanjut** — perlu grep semua `page.tsx` publik yang panggil
  `createTenantDb`/`getSettings` tanpa didahului cek `tenants.isActive`, tambahkan guard yang sama
  seperti di `layout.tsx`. **Catatan (2026-09-18)**: bug TERKAIT tapi BERBEDA ditemukan+difix —
  lihat `docs/lessons-learned.md` [2026-09-18] "Segmen URL `[id]` mentah dipakai langsung di query
  kolom UUID" (6 halaman `[tenant]/{modul}/[id]`, error `invalid input syntax for type uuid`,
  bukan `relation does not exist`). Item INI (slug tenant palsu → `relation tenant_X.settings does
  not exist`) masih genuinely belum diinvestigasi — jangan disangka sudah tertutup oleh fix di
  atas, dua kelas bug beda meski sama-sama trafik bot ke route dinamis `[tenant]`/`[id]`. Sudah
  dikonfirmasi aman: `getTenantSeoBase()` (`lib/tenant-seo.ts`) SELALU cek `tenants.isActive`
  SEBELUM `createTenantDb()` — caller yang cuma pakai fungsi ini (banyak `generateMetadata`)
  otomatis aman dari slug palsu, TIDAK perlu guard tambahan. Yang masih perlu diaudit: page/
  route yang panggil `createTenantDb`/`getSettings` LANGSUNG tanpa lewat `getTenantSeoBase()`.
- `getFirstTenantForUser()` loop O(n) — perlu tabel `public.user_tenant_index` saat tenant > 100
- `check-slug` endpoint perlu rate limiting per-IP (saat ini hanya referer check)
- `getTenantAccess()` dipanggil di layout DAN page — perlu `React.cache()` saat query makin banyak
- **[SELESAI Fase 1-4] Migrasi URL** — admin dashboard dipindah ke `/app/{slug}/*`, publik tetap `/{slug}/*`. Redirect 301 dari path lama di `next.config.ts`. Dokumen rencana lama (`docs/rencana-migrasi-url.md`) sudah dihapus (2026-08-25) setelah Fase 5-nya (admin subdomain `admin.ikpmjogja.com`) digantikan solusi lain — lihat baris di bawah.
- **Post-login routing multi-tenant tidak deterministik** — `getFirstTenantForUser()` tidak ada `ORDER BY`, user di 2+ tenant bisa dikirim ke tenant mana saja. Perlu difix sebelum tenant kedua aktif.
- ~~**Fase 5 URL migrasi** — admin subdomain~~ **SUDAH DIGANTIKAN**: proposal subdomain
  (`admin.ikpmjogja.com` via Cloudflare proxy) tidak pernah dieksekusi — kontradiktif dengan
  pendekatan SSL custom domain yang sudah berjalan (DNS-only + Certbot manual, bukan Cloudflare
  proxy). Solusi yang benar-benar dibangun dan live: **Admin-on-Custom-Domain path-based**
  (`{custom-domain}/admin/*`), selesai 2026-07-16, detail `docs/arsitektur-domain.md` § 7.
- **[EVALUASI DOMAIN SELESAI, SEBAGIAN DIEKSEKUSI] Arsitektur domain/URL menyeluruh (2026-07-16)** —
  sesi yang diminta di catatan `[RENCANA]` 2026-07-14. Hasil: **`docs/arsitektur-domain.md`** ditulis
  ulang total (versi lama 2026-05-26 punya beberapa klaim basi — dikoreksi, lihat § 8 dokumen tsb).
  Prinsip yang dikunci: **"satu domain = satu identitas, tidak boleh menyeberang"**. Status per
  temuan (update setelah re-review 2026-07-16 sore — dokumen sempat punya referensi rusak/§ yang
  tidak ada, sudah dibenahi juga, lihat lesson terpisah di bawah):
  - ✅ **Fixed**: footer publik (`dark-footer.tsx`+`light-footer.tsx`) yang bocor "Jalakarta —
    developed with ❤️ by Webane" ke custom domain — sudah dibungkus `{baseUrl !== "" && ...}`.
  - `tenants.subdomain` (Fase 2) ada kolom + ada input UI di `/settings/domain`, tapi **mati total**
    — tidak dibaca di manapun dalam kode routing. Menyesatkan admin yang mengisinya. **Belum difix.**
  - Duplikasi `isOwnHost(host) ? "/${slug}" : ""` dihitung ulang independen di ~15 file — bukan bug
    aktif, tapi pola berulang di balik beberapa bug custom-domain yang sudah pernah terjadi. **Belum
    dikonsolidasi.**
  - Komentar "SSL via Caddy" di `packages/db/src/schema/public/tenants.ts` (baris 29, 46) salah —
    infrastruktur nyata 100% Nginx+Certbot manual. **Belum dikoreksi.**
  - **Admin-on-Custom-Domain** (skenario diminta user: dashboard admin tenant via custom domain
    sendiri) — fitur belum ada kodenya sama sekali, ada guard aktif (sejak 2026-07-08) yang
    memblokirnya. **2 dari 2 keputusan produk sudah dijawab user** (§ 7.3 dokumen): Opsi B
    (path-based, `{custom-domain}/admin/*`) dipilih atas subdomain-based; auth cross-domain pakai
    sesi terpisah per domain (login manual) sebagai pendekatan awal. **Implementasi belum dimulai**
    — masih perlu cek collision slug `admin` di database production dulu (§ 7.1 dokumen) sebelum
    baris kode pertama, dan sinyal "mulai" eksplisit dari user.
  Roadmap sisa (§ 9 dokumen): koreksi 2 komentar/dokumen basi (murah) → putuskan nasib `subdomain`
  → konsolidasi `baseUrl` → Admin-on-Custom-Domain (implementasi, sudah tidak terblokir keputusan
  produk tapi tetap fitur besar security-sensitive).

- **[RENCANA] Invoice jatuh tempo — tidak ada konsekuensi otomatis (dicatat 2026-07-15)**:
  Ditemukan saat verifikasi cron `invoice-reminder` — status invoice **tidak pernah** otomatis
  berubah ke `overdue` setelah `due_date` lewat (grep konfirmasi: nol `UPDATE ... SET status =
  'overdue'` di seluruh kode), meski kolom status & UI (badge merah "Jatuh Tempo") sudah siap
  menampilkannya. Invoice yang telat tetap diam di `pending`/`partial` selamanya sampai dibayar
  atau admin batalkan manual — tidak ada pengingat susulan (cron cuma H-1 sekali), tidak ada denda,
  tidak ada auto-cancel. `dueDate` sendiri **hardcoded +3 hari** di dua tempat: `checkoutAction`
  (cart/actions.ts) dan `createLinkedInvoice` (packages/db/src/helpers/billing.ts).
  **Keputusan user**: biarkan seperti sekarang (customer boleh bayar kapan saja) — TAPI rencanakan
  ke depan: tambah setting di `/settings/payment` supaya **admin bisa atur sendiri** (1) berapa hari
  jatuh tempo invoice (ganti hardcoded +3 hari), (2) apakah invoice yang lewat jatuh tempo di-auto-
  cancel atau tidak (dan setelah berapa hari). Kalau nanti dikerjakan: perlu key baru di settings
  group `"payment"` (mis. `invoice_due_days`, `invoice_auto_cancel_enabled`,
  `invoice_auto_cancel_days`), cron baru untuk transisi status + auto-cancel (perhatikan: auto-
  cancel invoice tiket/produk perlu lepas kuota/stok yang ter-reserve, ikuti pola
  `cancelInvoiceAction` yang sudah ada). **Belum dijadwalkan eksekusi** — tunggu instruksi user.

## Prinsip Penggunaan CLAUDE.md

> **CLAUDE.md adalah project brain, bukan source of truth untuk status fitur.**
> Sebelum menyimpulkan fitur "belum ada", selalu verifikasi ke kode aktual.
> Status di CLAUDE.md cenderung tertinggal — kode yang berubah lebih cepat dari dokumentasi.

**Cara verifikasi cepat:**
```bash
# Cek file ada atau tidak
ls apps/web/components/website/public/event-cards/
# Cek fungsi ada atau tidak
grep -r "normalizePhone" apps/web/lib/phone.ts
# Cek integrasi di landing
grep -n "EventsSection" apps/web/components/website/public/landing-template.tsx
```

**Yang sudah pernah out-of-sync (dikoreksi 2026-05-16):**
- Public Link Picker: CLAUDE.md bilang "belum dimulai" → sudah ada 3 file + integrasi nav-menu
- EventCard + EventsSection + Agenda archive: CLAUDE.md bilang "DITUNDA" → 4 card + 3 designs + landing integration + `/{slug}/agenda` page lengkap
- Widget Area: CLAUDE.md bilang "belum dimulai" → `widget-area.tsx` sudah live
- View Counter: CLAUDE.md bilang "belum dimulai" → `lib/view-counter.ts` + post integration
- normalizePhone: CLAUDE.md bilang "belum dibuat" → `lib/phone.ts` sudah ada
- finance/ route: CLAUDE.md bilang "(belum dibuat)" → folder lengkap dengan actions.ts, billing/, dll
- profiles.ts: CLAUDE.md bilang "(BELUM)" → file ada di `packages/db/src/schema/public/`

## Arsitektur Modul Toko
> Detail lengkap: **`docs/arsitektur-product.md`**
> Sistem Mitra (anggota IKPM berjualan): **`docs/arsitektur-mitra.md`**
> Gambar produk: **`docs/arsitektur-image.md`** (module `shop` → hanya `square` + `square-large`)
> Front-end card + section: **`docs/arsitektur-card-section.md`**

- Dashboard: CRUD Produk + Pesanan + Kategori — **✅ Selesai**
- `ProductImage` menyimpan `variants` — pakai `square` untuk thumbnail, `square-large` untuk display besar
- Status produk: `draft → active → archived → draft`
- Nomor pesanan: `ORD-YYYYMM-NNNNN`
- Konfirmasi bayar → `recordIncome()` + kurangi stok
- Front-end `/toko` + `/toko/{slug}` + ProductCard (grid/list/ringkas) + ProductsSection — **⬜ Belum**
- **Sistem Mitra** — **✅ Phase 0–2 Selesai** (pengaturan toko, schema, admin approve/reject/suspend, frontend mitra di `/akun/mitra/*`, API CRUD produk mitra + validasi komisi). Phase 3 (integrasi card produk) belum. Arsitektur di `docs/arsitektur-mitra.md`.

## Arsitektur Modul Surat
> Peta dokumen, status fitur, fondasi schema/route/actions: **`docs/arsitektur-modul-surat.md`**
> Identitas surat, tujuan surat, format tanggal, render PDF: **`docs/arsitektur-surat.md`**
> Render body, merge fields, halaman detail: **`docs/arsitektur-surat-detail.md`**
> Layout TTD, slot-based signing, alur URL publik: **`docs/arsitektur-tandatangan.md`**

## Status Project (terkini)
> Ini status singkat yang di-OVERWRITE tiap kali berubah, BUKAN log yang ditambah terus.
> Riwayat detail tiap perbaikan ada di `docs/lessons-learned.md` dan `docs/arsitektur-*.md` masing-masing modul.

- **2027-01-02 — DEPLOY TERTUNDA (semua butir 2027-01-02 di bawah sudah push ke `main`, BELUM deploy):** di VPS jalankan
  migration **0141, 0142, 0143** (berurutan, sebelum build), lalu `bun install`, `bun run build`, `pm2 restart jalajogja`.
- **2027-01-02 — Toko di IKPM Pusat hanya bisa dilihat** (`READ_ONLY_MODULES` di `lib/tenant.ts`), tanpa migration.
- **2027-01-02 — Dokumen Pusat → tenant (salinan, internal; bisa dikunci): commit lokal, BELUM push, tanpa migration.**
  Penanda `documents.structured_data.fromPusat` hanya ditulis server. `docs/rencana-dokumen-kirim-pusat.md`.
- **2027-01-02 — Event: kabar ke organisasi lain + masuk Laporan Tahunan: commit lokal, BELUM push/deploy.
  Migration 0143 wajib sebelum kode.** Event dari Program Kerja tidak punya opsi Laporan. Baris `activities` dari Event dikenali lewat `detail.eventId`. `docs/rencana-event-sinergi.md`.
- **2027-01-02 — Surat antar-organisasi (unggah, kirim, terima, tautan bagikan): commit lokal, BELUM push/deploy, tanpa
  migration.** Penanda `letters.inter_tenant_to` hanya ditulis server (`lib/letter-send.server.ts`); `merge_fields.share.*`
  tidak diterima dari klien. `docs/rencana-surat-kirim-antar-organisasi.md`.
- **2027-01-02 — Pengumuman antar-organisasi (Pusat/platform → dashboard pengurus, kabar laporan → Pusat): commit lokal,
  BELUM push/deploy, TANPA migration** (dalam modul Pengumuman). `docs/rencana-notifikasi-dashboard.md`.
- **2027-01-02 — Kirim ke PP (laporan tahunan ke tenant IKPM Pusat, ADR-0017): commit lokal, BELUM push/deploy.
  Migration 0141 + 0142 wajib sebelum kode.** Juga filter + ekspor anggota per organisasi di Pusat. Juga menu PC IKPM dan filternya. Sisa
  (impor PP): `docs/rencana-tenant-pusat.md`.
  DB lokal punya tenant `ikpm-pusat` untuk pengembangan (akun `pusat@lokal.test`).
- **2027-01-02 — SEO situs Jalakarta (`/tentang`, sitemap, Search Console/GTM/GA4/Bing di `/platform/settings`): commit lokal,
  BELUM push/deploy. Migration 0140 wajib sebelum kode.** Hanya halaman Jalakarta; tenant tidak ikut. `docs/rencana-seo-platform.md`.
- **2027-01-01 — Popup/kartu "Pendaftaran belum selesai": commit lokal, BELUM push/deploy, tanpa migration.** Langkah mengikuti
  syarat tiap forum; yang hanya mampir juga mendapat ajakan (bisa ditutup). `docs/rencana-panduan-pendaftaran.md`.
- **2027-01-01 — Dokumentasi pengguna `/dokumentasi` (136 panduan bergambar): sudah di `main`, BELUM push/deploy, tanpa migration.**
  Fitur berubah = panduan dan gambarnya ikut diperbarui. Sebelum deploy cek tidak ada tenant ber-slug `dokumentasi`.
  Lima bug temuan dokumentasi sudah diperbaiki (commit lokal, tanpa migration); panduannya sudah
  disesuaikan. Temuan tersisa: `docs/temuan-dokumentasi.md`.
- **2027-01-01 — Pendaftaran organisasi tahap 1–3 + Syarat/Privasi: commit lokal, BELUM push/deploy.** Migration **0138 + 0139
  wajib sebelum kode** (bersama 0137). Slug tenant baru wajib lolos `RESERVED_SLUGS` (`lib/tenant-provision.server.ts`).
  `docs/rencana-pendaftaran-tenant.md`.
- **2027-01-01 — Satu font brand untuk website dan dokumen: commit lokal, BELUM push/deploy. Migration 0137 wajib sebelum kode.**
  Daftar font HANYA di `apps/web/lib/fonts.ts`; berkas di `public/fonts`. `docs/rencana-font-brand.md` § 8.
  Pengaturan Website + SEO pindah ke Website → Pengaturan (`/website/pengaturan/*`), alamat lama dialihkan.
- **2027-01-01 — Menu navigasi dengan submenu (dua tingkat) + perbaikan SVG unggahan: commit lokal, BELUM push/deploy.**
  Menu publik WAJIB dirender lewat `components/website/public/nav/`.
  Sekalian: QR Laporan Tahunan menampilkan ringkasan keuangan beku — **migration 0136 wajib sebelum kode**.
  Laporan terkunci hanya sesudah ada tanda tangan; tanda tangan bisa dicabut. Setelah deploy jalankan `scripts/harden-svg.ts`
  (dry-run lalu `--apply`) di VPS. Menu sendiri tanpa migration. `docs/arsitektur-menu-navigasi.md`.
- **2026-12-30 — Program Kerja (tahap 1–5), periode otomatis dari tanggal, pengurus lama + sejarah ketua: DEPLOYED di VPS**
  (sampai `eb38ff25`, migration 0128–0132; `/susunan-pengurus/sejarah` 200, log error kosong; fitur di balik login belum
  dikonfirmasi user di produksi). Akses dari jabatan di divisi (ADR-0013). Pelaksanaan =
  kegiatan Laporan Tahunan (diubah hanya lewat Program Kerja). `docs/rencana-program-kerja.md`.
  Tahap 5 (2026-12-30): hierarki "induk divisi", ACC oleh atasan (ADR-0014), tanpa migration.
  Status periode kini otomatis dari tanggal (ADR-0015, `rencana-pengurus-periode.md` § 12).
  Pengurus lama nama saja + halaman "Ketua dari Masa ke Masa" (§ 13).
  Tata letak laman publik per divisi + koordinator + judul h1/h2 (§ 14): push + DEPLOYED, tanpa migration.
- **2026-12-29 — Modul Pengurus di-upgrade (tahap 1–5 SELESAI KODE, commit lokal, BELUM push/deploy):** pengaturan masa,
  Role Kustom dipindah, periode kepengurusan, staf non-anggota, penegakan akses (mati sampai owner menyalakan).
  **Migration 0123 → 0124 → 0125 → 0126 wajib sebelum kode** (0123–0126 sudah jalan di VPS).
  Cabut akses tidak menghapus pengguna (ADR-0012, **migration 0127**) dan SEO susunan pengurus per periode: DEPLOYED.
  Staf bisa dipilih dari anggota; satu orang satu akun (§ 10).
  Hak akses pengurus kini per divisi per periode (peran "Ikut Divisi", ADR-0011, § 9); role kustom untuk staf. Sebelum deploy cek tenant ber-owner ganda. Belum diuji di browser:
  aktivasi periode, undangan staf (email), penegakan sebagai owner. Laman publik
  `/{slug}/susunan-pengurus/{masa}` (§ 8, masuk sitemap). `docs/rencana-pengurus-periode.md`.
- **2026-12-29 — Modul Anggota disatukan (selesai kode, BELUM push/deploy, tanpa migration):** menu Ekosistem dan
  Pengaturan → Keanggotaan pindah ke `/app/{slug}/members/{sinergi,pengaturan}`; alamat lama dialihkan. Simpan pengaturan:
  `canManageMembership`. Akun tetap menu sendiri (bawaan), Pengurus modul tersendiri (berikutnya).
  `docs/rencana-modul-keanggotaan.md`. Grafik tren Bulanan/Tahunan di dashboard anggota (dasar = nomor induk) dan dashboard umum. Dashboard anggota juga memuat peta sebaran + rangkuman isian anggota (omzet hanya admin). Export Anggota XLSX pilih kolom + pernyataan tanggung jawab tercatat (**migration 0122 wajib sebelum kode**).
- **2026-12-29 — DEPLOYED di VPS dan dikonfirmasi user "aman semua" (sampai `3961ae0d`):** Dokumentasi Surat (migration 0121,
  `docs/rencana-surat-dokumentasi.md`); better-auth 1.7.32; perbaikan Dokumen `?category=`; reset password lewat email +
  `/app/lupa-password`; batas reset per email + IP asli pengunjung (snippet `real_ip` Cloudflare terpasang di Nginx
  `jalakarta.com`). `docs/audit-akun-2026-12.md`, `docs/lessons-learned.md` [2026-12-29].
- **2026-12-27 — Laporan Tahunan (isian per tahun + PDF, galeri foto, sampul): sudah push + DEPLOYED** (migration 0120).
   Target 2026, batas 20 Jan 2027, forbis dulu. Belum: impor Excel bendahara
  (menunggu contoh), DOCX, tanda tangan digital. `docs/rencana-laporan-tahunan.md`.
  2026-12-30: lampiran keuangan (rincian + rekap bulanan) deployed; rincian berkategori IKPM mengisi tabel BAB IV otomatis
  (sudah push, deploy belum dikonfirmasi). Sinkron dengan jurnal dibahas awal 2027.
- **2027-01-01 — DEPLOYED (`76c39129`, migration 0135):** Dokumen diperketat, file dokumen di bucket privat (3 file lama
  sudah dipindah, URL publik lama 404, cron `cleanup-document-uploads` 03:25), 3 tautan menu (Pengumuman, Program
  Sinergi, Gabung), coretan tanda tangan laporan hanya untuk pengurus. Belum diuji user: unggah dokumen baru.
  Belum dikerjakan: menu navigasi jadi komponen (menunggu keputusan user), SVG unggahan, log cron backup tidak terbentuk.
- **2027-01-01 — DEPLOYED, dikonfirmasi user "aman"** (sampai `3f4a5380`; migration 0133 + 0134): Notulensi tahap 1–4
  (`docs/rencana-notulensi.md` § 5), tanda tangan digital Laporan Tahunan (`docs/rencana-laporan-tahunan.md`), tabel daftar
  dashboard seragam, pesan pendaftaran sinkron + tombol WhatsApp admin (`docs/arsitektur-akun.md`).
  Aturan: daftar baru WAJIB pakai `ResponsiveTable` + `ListPage` (`docs/rencana-tabel-seragam.md`).
- **2026-12-27 — Surat: editor berhalaman, tanda tangan penerima (`{{ttd.penerima}}`, verifikasi 6 digit nomor HP), Lampiran,
  Susunan nama, isian variabel. Sudah push + DEPLOYED.** Migration 0118 + 0119.
  **MoU BELUM dibuat dan belum dicoba** (rencana: dua pihak + NIK kontak + verifikasi KETAT pakai kode).
  `docs/rencana-surat-mou-kesediaan.md`. Audit Surat sebelumnya (0117) sudah deploy.
- **2026-12-26 — Sinergi satu sumber (kode selesai, belum push):** tawaran/kebutuhan HANYA dari entri Usaha/Profesional/
  Pesantren; jangan baca `member_needs.needed_tags` / `need_posts` lagi. `docs/rencana-sinergi-anggota.md` § 12.
- **2026-12-26 — Profesional / ASN / Pegawai / Pendidik: selesai + audit.** Migration **0116 wajib sebelum kode** di VPS.
  Yang tidak membuka jasa = data internal; query publik baru WAJIB lewat `publicProfessional()`.
  Detail: `docs/arsitektur-profesional.md` § 14. Panduan pendaftaran bertahap sudah deploy (`docs/rencana-panduan-pendaftaran.md`).
- **2026-12-26 — Audit akun publik, tahap 1 (lubang ambil alih akun) SELESAI KODE, belum push/deploy/uji browser, tanpa migration.**
  Aturan: simpan nomor wajib `phoneTaken()`; OTP login/reset tidak pernah lewat email. Detail: `docs/audit-akun-2026-12.md`.
- **2026-12-26 — Akun publik upgrade jadi anggota (`/akun/jadi-anggota`): selesai kode, belum push/deploy/uji browser, tanpa
  migration.** Keputusan user: sama seperti daftar anggota biasa, tanpa persetujuan. `docs/rencana-akun-naik-anggota.md`.
- **2026-12-26 — Sisa temuan akun tuntas (termasuk Critical lama: buat tenant mandiri lewat Server Action).** Belum push/deploy.
  Sebelum deploy cek daftar tenant di VPS. `docs/audit-akun-2026-12.md` § 9.
- **2026-12-26 — Audit modul Donasi: selesai kode, tanpa migration.** Input donasi pengurus kini lewat tagihan (tabel
  `donations` benar-benar legacy), biaya sembelih terpisah, penyaluran donasi lewat Pengeluaran. **Ditunda:** stok + peserta
  qurban (sesi qurban). Detail: `docs/audit-donasi-2026-12.md`.
- **2026-12-25 — Program Sinergi** (Anggota → Program Sinergi). Sudah push + deploy (`0f99199`, migration 0112).
  **2026-12-26, commit lokal BELUM push:** batas anti-banjir, email pengurus, hapus kiriman, tampilan kartu + filter,
  Cloudflare Turnstile (env `TURNSTILE_SITE_KEY`/`TURNSTILE_SECRET_KEY`, kosong = mati), paginasi, formulir jadi popup
  yang HANYA sampai ke pengurus, pesan WhatsApp terisi. **Migration 0113 wajib di VPS.** Kunci Turnstile sudah ada di lokal,
  belum dikonfirmasi di VPS. Sudah push sampai `42cb6a95`. **SEO + sitemap (§ 16): commit lokal, BELUM push; migration
  0114 wajib sebelum build.** Detail: `docs/rencana-program-sinergi.md` § 12–16.
- **2026-12-26 — SEO total tahap 1–6 + satu H1 + audit keamanan: SELESAI, DEPLOYED** (`80425575`, migration 0114 + 0115;
  `check-h1.ts https://forbis.id` → 137 halaman lulus). Aturan: halaman tenant hanya memakai identitas tenant itu (tanpa nama
  platform). GTM hanya di domain sendiri; tautan daring hanya untuk peserta terkonfirmasi. Belum diuji: tracker di browser
  sungguhan. Detail: `docs/rencana-audit-seo.md` § 8–14.
- **2026-12-25 — Pengumuman + lonceng** (sudah push). Migration **0111 wajib sebelum build**. Belum dikonfirmasi user di
  produksi. Detail: `docs/rencana-pengumuman.md`.
- **2026-12-25 — Login Google.** Masuk + daftar (klaim lewat email) live, dikonfirmasi user.
  Lepas akun salah klaim (tenant: hanya akun Google tanpa password; platform: semua) — migration **0110 wajib sebelum build**.
  Detail + sisa risiko: `docs/arsitektur-login-google.md`.
- **2026-12-24 — Upgrade modul Anggota.** Sudah deploy: celah akses, simpan per entri, kunci edit, submenu, reset lewat kode aktivasi (migration 0098+0099).
  **Selesai kode, BELUM push/deploy, belum uji browser:** undangan pengurus (ganti password buatan admin), peran kustom level Edit/Hapus,
  admin isi Pesantren/Profesional/Foto, tampilan detail anggota baru, persetujuan anggota atas perubahan data sensitif (ADR-0007, **migration 0100 wajib sebelum kode**).
  Keputusan user: OTP tetap lewat WA tenant masing-masing, cadangan email (§ 12.2, risiko pemegang HP gateway tercatat di sana).
  Aturan: semua jalur yang menyentuh login anggota wajib lewat `lib/member-access.server.ts`; cek izin pakai `canEdit`/`canDelete`/`canWrite`. SOP wajib: `docs/SOP.md`.
  Detail: `docs/arsitektur-anggota-upgrade.md`; retrofit: `docs/rencana-retrofit-keamanan.md`.
  **2026-12-25:** Sinergi Anggota tahap 1–3 dan peta sebaran (Google Maps, migration 0106) sudah push; peta tampil di produksi
  setelah domain diizinkan di API key. Filter "Data Belum Lengkap" (§ 13) selesai kode, BELUM push/deploy/uji browser.
- **HANDOFF SESI TERAKHIR — 2026-11-04 (BACA INI DULU saat sesi baru).** Seluruh modul **Produsen** (portal, produk, voucher, bagi hasil, pencairan, dashboard) KODE SELESAI. Status git: `main` bersih & ter-push sampai `e53eaa9` (dashboard). **DEPLOYED & dikonfirmasi user di VPS:** produk/voucher produsen (migration 0093+0094), refaktor form bersama + gratis ongkir produsen (K31–K40), **pencairan (migration 0095, 0096, 0097)**, cron `producer-settlement` terverifikasi (`{"completed":0,"blocked":{}}`). **Belum dikonfirmasi user:** deploy `e53eaa9` (Dashboard Produsen, tanpa migration) dan apakah 2 baris crontab (`producer-settlement` 03:40, `producer-balance-reminder` 03:50) sudah dipasang di `crontab -e` VPS (format sama dengan baris `cleanup-pengajuan-produsen`).
  **Belum diuji di browser (user akan cek):** UI Pencairan (portal + admin), Dashboard Produsen, form produk produsen di HP, dialog daerah Gratis Ongkir. **Kerja berikutnya yang paling mungkin:** (1) user menerbitkan Syarat & Ketentuan Produsen (prompt penyusun S&K sudah diberikan di chat; hasilnya diisi `{{penanda}}`, ditelaah penasihat hukum, ditempel di Toko → Pengaturan → draf → terbit — MENGUNCI semua produsen sampai tanda tangan ulang); (2) perbaikan dari hasil uji browser; (3) backlog di bawah.
  **Backlog produsen (jangan dimulai tanpa diminta):** C1c pelacakan RajaOngkir → pengiriman selesai +2 hari (butuh keputusan realokasi kuota 100/hari, § 13.5 dokumen pencairan); Laporan Keuangan (`splitIncomeByDomain`) belum memisahkan Hutang Produsen dari Pendapatan Toko pada rentang lunas→selesai; refund belum otomatis (alat manual admin ada); kartu Stok & Berat form produk masih berbentuk baris (user: biarkan dulu); validasi tipe/aktif akun jurnal & cek akun 2300 lama (audit Low); stok/uji browser lain di daftar terbuka masing-masing dokumen. **Aturan kerja yang ditegaskan user sesi ini:** perintah untuk dijalankan di VPS HARUS satu baris pendek (heredoc multi-baris rusak saat ditempel — lessons-learned 2026-11-04); push hanya bila user bilang "push"; repo di VPS = `/var/www/jalajogja`; data produksi: diagnosis SELECT dulu, baru koreksi.
- **Dashboard Produsen (2026-11-04, push `e53eaa9`, tanpa migration)**: KPI saldo, **Tren Pemasukan vs Pencairan** (komponen grafik sama dengan admin), produk paling laku + jumlah pembeli, perlu tindakan, alur pengiriman, ringkasan penjualan, daerah pembeli, produk/kuota, voucher, pencairan terakhir — `docs/arsitektur-portal-produsen.md` § 29.
- **Pencairan dana produsen (2026-11-04, DEPLOYED, migration 0095–0097)**: saldo per pengiriman (konfirmasi pembeli / otomatis 10 hari), rekening terenkripsi (ganti berlaku 24 jam), pengajuan → bendahara/ketua setujui → transfer dengan **bukti wajib** (biaya transfer dipotong dari produsen), jurnal otomatis (Hutang Produsen 2300), refund → hutang, tahan pengiriman, notifikasi, pengingat 30 hari, pesanan MODEL LAMA (sebelum 2026-11-03) ditandai `payout_legacy` dan tak pernah dicairkan. Audit 0C/0H, temuan diperbaiki. Detail + runbook: `docs/arsitektur-pencairan-produsen.md` § 12–13.
- **Produk & Voucher produsen + refaktor (2026-11-03/04, DEPLOYED)**: produsen mengelola produk sendiri lewat `ProductForm` BERSAMA admin (variasi, gudang, status draft→aktif, slug/SKU/SEO terbatas, tabel+gambar Media Library anggota di editor, **Gratis Ongkir milik produsen**), voucher dua jenis, bagi hasil K18–K25 (snapshot per baris pesanan), admin dapat membekukan produk (K30, slug produk beku tetap boleh diubah produsen — keputusan user), checkout publik hanya menerima produk berstatus `active` (K34), filter "hanya produk tenant" di daftar produk admin. Keputusan K18–K40: `docs/arsitektur-produk-produsen.md`.
- **2026-11-03 — Syarat & Ketentuan Produsen + tanda tangan digital** (KODE SELESAI T1–T4, type-check + build bersih, audit `security-auditor` 0 Critical/High; PUSHED ke main (sampai `575bcf0`) dan DEPLOYED di VPS 2026-11-03 — migration `0090` jalan; user mengonfirmasi hasil deploy/uji "sementara sesuai", rincian langkah uji browser yang sudah dicoba belum dirinci).
  Teks syarat dikelola di `/toko/pengaturan` (draf → terbit, versi tak bisa diedit); produsen wajib membaca + tanda tangan digital (satu sisi) sebelum portal terbuka; terbit versi baru = SEMUA produsen tanda tangan ulang.
  Penjaga `getProducerAccess` fail-closed bila syarat belum ditandatangani; halaman portal dialihkan ke `/portal-produsen/syarat`; bukti diverifikasi lewat `/{slug}/verify/{hash}`.
  **Urutan deploy (sudah dijalankan): migration `0090` DULU, baru build/restart. Menerbitkan syarat = SEMUA produsen tenant itu langsung terkunci — terbitkan hanya saat siap.**
  Terbuka: uji browser rinci (dua tab bersamaan, versi 2 mengunci ulang); perbaikan akar XSS di renderer bersama `lib/letter-render.ts` (butuh keputusan user — `docs/lessons-learned.md` [2026-11-03]); uji browser alur penuh; kolom `ip` bukti belum tepercaya (menunggu keputusan `real_ip` Nginx).
  Detail: `docs/arsitektur-portal-produsen.md` § 28.
- **2026-11-03 — Pengajuan Produsen (KODE SELESAI P1–P7)**: anggota tenant mengajukan jadi produsen (form + foto/dokumen di bucket privat `private-{slug}`), pengurus (izin `anggota:full` + `toko:read` = Owner/Ketua/Sekretaris) menyetujui/menolak
  dari `/app/{slug}/toko/produsen/pengajuan` (setujui atomik → produsen + akses login), email keputusan, cron pembersihan berkas, produsen boleh di banyak tenant (migration `0091`), saklar per tenant di Pengaturan Toko (default MATI).
  Arsitektur + runbook deploy + daftar terbuka: `docs/arsitektur-pengajuan-produsen.md` (§ 19 keputusan terbuka, § 21 regresi & deploy). Regresi: `apps/web/scripts/smoke-producer-application.ts` (41 pengecekan, hanya DB lokal).
  Migration baru: `0091`, `0092` (wajib sebelum kode). Crontab baru: `cleanup-pengajuan-produsen`. Nginx: `client_max_body_size 10m` untuk route unggah. Belum: tahap produk (produsen unggah produk sendiri), model harga/bagi hasil final.
- **2026-10-30 — Integrasi & Pelacakan SEO** (SELESAI, deployed, diuji di tenant `forbis`: GA4 + Search Console masuk): tab di `/settings/seo`
  untuk Search Console, Bing, GTM, GA4, Meta Pixel — gratis semua paket, admin isi ID saja (regex ketat `lib/tracking-ids.ts`), dipasang hanya di
  front-end publik. Migration `0074` sudah jalan di VPS. Detail: `docs/arsitektur-seo.md` § 3. Belum diuji sungguhan: GTM dan Meta Pixel.
- **2026-10-30 — Notifikasi Email (Fase 1–4 SELESAI, DEPLOYED)**: email jadi kanal utama notifikasi pelanggan, WA pelengkap
  (`channel_mode` default `email_first`); fallback SMTP platform (From = nama tenant @domain platform, Reply-To = kontak tenant); password SMTP
  tenant terenkripsi (`SMTP_ENCRYPTION_KEY`); preset Gmail/Resend/Brevo; From per domain tenant lewat `SMTP_VERIFIED_DOMAINS` (diatur platform admin);
  email undangan pengurus otomatis. Tanpa migration.
  TERVERIFIKASI online: tes email SMTP tenant (Gmail App Password, tenant `forbis`) masuk; SMTP platform = Resend, domain `jalakarta.com` verified
  (From `no-reply@jalakarta.com`), email tagihan nyata masuk dengan SPF PASS + DKIM PASS (2026-10-31). DMARC: record `_dmarc` (`p=none`) ditambahkan
  2026-10-31; 2 email uji pertama masih `FAIL` (dugaan cache negatif ~30 mnt, belum dikonfirmasi PASS — cek ulang). BELUM diverifikasi online: simpan SMTP
  + muat ulang (password tak tampil), UI kanal di `/settings/notifications`, email undangan pengurus, From per domain tenant. Catatan: Resend TIDAK bisa
  kirim dari alamat Gmail (butuh domain terverifikasi); paket gratis ±100 email/hari.
  Detail + status: `docs/arsitektur-notifikasi-email.md` § 8.
- **2026-10-30 — Ikon tenant (favicon/apple-touch/manifest) SELESAI + DEPLOYED**: ikon tenant kini PNG per ukuran lewat `/{slug}/tenant-icon/{size}`
  (sumber favicon → cadangan logo), manifest per tenant, `app/favicon.ico` dihapus (penyebab ikon generik), middleware tak lagi mengecualikan favicon/manifest.
  Tanpa migration. TERVERIFIKASI via curl di VPS (tenant `forbis`): tautan `<link>` semua ke `/forbis/tenant-icon/*` (tanpa `/favicon.ico` generik),
  endpoint `200 image/png`, manifest bernama tenant. BELUM diuji di perangkat: tab browser, iPhone (apple-touch-icon PNG 180), Android, custom domain.
  Detail: `docs/arsitektur-favicon.md` § 7.
- **2026-11-01 — PORTAL PRODUSEN + CETAK LABEL + PENGIRIMAN PER PRODUSEN** (rincian: `docs/arsitektur-portal-produsen.md` — mulai dari "PETA STATUS" di bagian atas; ADR: `docs/decisions/adr-0005-pengiriman-per-produsen.md`; catatan sesi: memory `project_session_log_20261101`).
  **DEPLOYED di VPS (sampai commit `0c7bbde`; migration 0075–0081 sudah jalan di 5 tenant):** portal produsen `/app/{slug}/portal-produsen` dengan sidebar (Dashboard [kosong] · Produk · Pesanan · Pengiriman · Profil);
  Pesanan lunas + filter status + cetak masal; **Batch pengiriman** (nama `DDMMYYYY0001`; Buat Batch dari tabel, juga oleh admin atas nama produsen; Tandai Dikemas manual; **Input/Ubah Resi + foto resi** WebP di Media Library anggota
  `member_media.purpose='resi'`, dihapus otomatis 30 hari — cron `cleanup-resi` terpasang); **Profil + Gudang Pengiriman** (format RajaOngkir → kota asal ongkir); **Cetak label PDF** (7 format, Inter, Code128, logo kurir di Pengaturan Toko → Logo Kurir;
  cetak = Diproses→Dikemas otomatis); halaman detail pesanan admin & produsen = SATU komponen `OrderDetailView`; tab "Pesanan Masuk" produk = `OrdersTable` bersama. COD TIDAK dipakai sistem ini (kode dorman).
  **SUDAH DI-PUSH + DEPLOYED di VPS 2026-11-01 (`3cf914a`, `bf071d0`, `6241288`; VPS di `62412881`):** **F2** checkout per produsen + **F3** portal per PENGIRIMAN (satu invoice multi-produsen = satu pengiriman per produsen; kolom `producer_id` di `invoice_items` & `invoice_shipping_lines`; batch memuat pengiriman).
  **STATUS DEPLOY F2+F3 (dikonfirmasi dari output VPS user 2026-11-01):** `git pull` sampai `6241288` ✓; migration `0082` dijalankan SEKALI (sebelum build; NOTICE 5 tenant — pc-ikpm-jogjakarta, visikita, forcreator, ikpm-pusat, forbis — semua "tautan terisi 0" = belum ada batch lama, wajar) ✓; `bun install && bun run build` sukses ✓; `pm2 restart` + `flush` ✓; log PM2 bersih (Next 15.5.24 Ready 738ms) ✓. **Belum:** (a) `0082` ulang sekali setelah build (idempotent; praktis tak berubah karena 0 tautan, tapi catat), (b) verifikasi 0081 di `forbis`/`visikita` (query § 24.9) belum dikonfirmasi, (c) uji § 24.8 (skenario A+B dua produsen) di browser production belum dilakukan. Commit docs `e9db929` belum di-push (hanya dokumentasi).
  SEBELUM kode; (4) `bun install && bun run build && pm2 restart jalajogja && pm2 flush jalajogja`; (5) jalankan `0082` ULANG sekali; (6) uji § 24.8. Pembeli dengan tab checkout lama akan melihat "Muat ulang halaman checkout" sebentar.
  **TERUJI user di production:** sampai pembuatan batch + cron `cleanup-resi` (`{"deleted":0,"failed":0,"tenantsSkipped":[]}`, uji dengan data nyata belum karena belum ada foto resi). **BELUM dikonfirmasi user:** cetak label PDF di production, Input/Ubah Resi + foto nyata,
  notifikasi Diproses/Dikirim ke pelanggan, Profil/Gudang + kota asal checkout, Buat Batch masal & filter, Logo Kurir, halaman detail "persis sama" setelah koreksi, hapus otomatis 30 hari dengan data nyata.
  **SISA PEKERJAAN pengiriman per produsen:** F4 (verifikasi mendalam label/resi/fulfillment admin pada pesanan multi-produsen) & F5 (laporan produk, ekspor pembeli, notifikasi PJ, `invoice-detail-client` masih berasumsi satu baris tenant per invoice). Pesanan lama ambigu hanya terlihat admin.
  **KEPUTUSAN TERBUKA (jangan ditebak, tanya user):** (a) PRA-EKSISTING: `updateFulfillmentStatusAction`/`updateAdminShippingTrackingAction` (`finance/billing/actions.ts`) tanpa `hasFullAccess(toko)` — perbaiki? (b) viewer toko (akses baca) boleh melihat email/alamat pelanggan? (c) arti "untung saya" produsen,
  export untuk produsen, audit log lihat data pembeli, gating paket modul, `/app/login?tenant=`; (d) batch buatan admin belum mencatat pembuat (kolom + migration); (e) verifikasi lokasi RajaOngkir di server saat simpan gudang (ditunda: butuh kunci API asli).
  **"Nanti" (user bilang nanti, jangan mulai sendiri):** Dashboard produsen (kosong), integrasi status Mitra, nginx `client_max_body_size 10m` untuk `/api/produsen/` (opsional), tautan `/{slug}/akun` di Profil untuk custom domain.
  **Aturan kerja sesi ini:** dokumen/rencana DULU → kode → `tsc` + build → audit subagent `security-auditor` → perbaiki temuan → commit; **push hanya bila user minta** (saat user bilang "sekaligus push" itu eksplisit). Instruksi "sama persis" = satu komponen bersama, jika ragu TANYA dulu (memory `feedback_same_means_identical_ask_first`).
  Alat dev lokal: `apps/web/scripts/{preview-labels,smoke-labels,stub-server-only}.ts` (pratinjau PDF label & uji data nyata tanpa Next; jalankan `bun run --preload ./scripts/stub-server-only.ts scripts/<x>.ts`). DB dev lokal sudah dimigrasi 0070, 0075–0082.
- **2026-10-31 — SMTP platform = Resend** (domain `jalakarta.com` verified; SPF+DKIM PASS; DMARC record ditambahkan, dua uji awal masih FAIL — dugaan cache ~30 mnt, cek ulang). Lihat bullet email di atas.
- **Terbuka (dicatat 2026-10-30, belum diputuskan)**: (a) log produksi sekali memuat `DYNAMIC_SERVER_USAGE` di menit pertama pasca-restart — tidak bisa direproduksi
  (7 URL, 0 error), semua halaman `200`; pantau saja. (b) Peringatan Better Auth "Rate limiting could not determine a client IP … single shared per-path bucket":
  `lib/auth.ts` belum punya `advanced.ipAddress`; perbaikan butuh keputusan header IP tepercaya (Nginx `real_ip` + `CF-Connecting-IP`) — risiko bila salah:
  header bisa dipalsukan sehingga pembatas laju bisa dilewati.
- **Sesi 2026-10-10 — ringkasan** (detail + keputusan: memory `project_session_log_20261010` dan dokumen masing-masing).
  Status git: SEMUA sudah di-push (`99875ec`, 2026-10-11) dan di-deploy ke VPS (migration `0073` jalan; build+restart OK; user cek "lainnya aman").
  Cron `pj-digest` TIAP JAM sudah dipasang di crontab user `webane` (log `/var/log/jalajogja-cron.log`); panggilan manual → `{"ok":true,"sent":{...0}}`.
  MASIH HARUS dicek user: (a) log cron setelah 00:00 UTC (07:00 WIB) berisi `ok:true`; (b) uji kirim sungguhan WA/email digest + tautan
  verifikasi (isi PJ 1 tenant uji + 1 pembayaran "menunggu verifikasi", tunggu jam 13/16/18 WIB) — `docs/arsitektur-notifikasi-pengurus.md` § 8.5.
  1. **Forum: persetujuan pengurus opsional** (`requireApproval` di `/settings/keanggotaan`) + suspend/reject TIDAK bisa diaktifkan
     ulang oleh anggota (hanya admin; tombol "Setujui Kembali" untuk rejected) — `docs/arsitektur-gabung-forum.md` § 9g.
  2. **Notifikasi PJ** — verifikasi bendahara via tautan tanpa login (`/{slug}/verifikasi/{token}`, kata sandi = 4 digit HP PJ) +
     digest keuangan 13/16/18 + digest harian 16.00 keanggotaan/toko/donasi/event; inti verifikasi bersama di
     `lib/payment-verification.server.ts`; cron `/api/cron/pj-digest` TIAP JAM (belum dipasang di VPS) — `docs/arsitektur-notifikasi-pengurus.md` § 8.
     Security review (subagent) sudah dijalankan 2x, temuan diperbaiki. Belum diuji: kirim WA/email sungguhan.
  Aturan kerja baru: type-check → security review → baru commit (memory `feedback_security_review_before_commit`).
  Selesai sesi ini juga: rate limit checkout, OTP checkout via email, produsen fase 4, cadangan PJ + template digest editable, alumni BUKAN anggota
  (tiket khusus anggota dijaga server), lookup-member menyamarkan nama (stambuk/email).
  Terbuka / ditunda (detail: memory `project_session_log_20261010` bagian "Backlog"): harga produk mitra (DITUNDA user), laporan per produsen
  (rencana `docs/arsitektur-produsen.md` § 14, DITUNDA user), tindak lanjut `resolveIdentity` email, voucher `restrictPhone/Email`, filter
  `forum_status` di direktori publik (diputuskan: tampil semua dulu), `real_ip_header CF-Connecting-IP` (opsional).
- Sesi 2026-10-08/09 (SEMUA sudah deploy + terverifikasi): fix gate OTP checkout, model harga Dasar/Publik/Anggota, Laporan Produk,
  stok produk bervariasi, produsen produk fase 1–3 — lihat memory `project_session_log_20261009`.
- Backlog lama belum dikonfirmasi statusnya (perlu verifikasi manual apakah sudah dikerjakan di
  sesi lain atau masih tertunda): sertifikat PDF untuk donasi, fitur V8 (cek stok produk),
  Donasi Rutin (siklus R1-R7, termasuk subscriptions `/{slug}/akun/subscriptions`), dan Fase 5
  migrasi URL (admin subdomain terpisah `admin.ikpmjogja.com`).
- Backlog lain belum dikonfirmasi statusnya (cek ulang sebelum diasumsikan masih relevan):
  Role System (email invite SUDAH otomatis sejak 2026-10-30; update role UI
  pengguna aktif; notifikasi login pertama), Modul Dokumen (uploader name di version history perlu
  cross-schema join `tenant.users` → `public.user`), Surat (inter-tenant letters, attachment
  MediaPicker), Keuangan (Budget UI, export PDF laporan — detail `docs/arsitektur-keuangan.md`),
  Billing Phase 2 (public cart/checkout) & Phase 3 (integrasi modul existing — cek status aktual,
  kemungkinan sudah lebih maju), View Counter Step 10 (tampil di detail publik ≥50 — detail
  `docs/arsitektur-views-count.md`), Member Media Library Phase 1-4 (upload foto sendiri, lihat
  file sendiri, MemberMediaPicker — detail `docs/arsitektur-medialibrary.md`), WhatsApp Gateway
  Fase 4-6 (fulfillment, event, surat), cron reminder (`invoice_reminder`, `event_reminder`), quota
  enforcement/addon billing (detail `docs/arsitektur-whatsapp.md` § 12 dan § 16).

## Arsitektur Modul Billing
> Detail lengkap: **`docs/arsitektur-billing.md`**

Billing adalah lapisan universal antara modul produk (Toko/Donasi/Event) dan Keuangan.
**Posisi di UI: submenu di bawah Keuangan** (bukan modul terpisah di sidebar).

Alur: Cart → Checkout (input HP/email, lookup member) → Invoice → Payment → Finance Verifikasi → Jurnal.

**Keputusan desain yang dikunci:**
- Guest boleh tambah ke cart, tapi checkout wajib input minimal HP atau email
- Harga di cart adalah snapshot — tidak berubah meski admin edit harga produk
- Cicilan (`installment_plans`) default hidden — admin publish manual per program
- Cart session via httpOnly cookie (TTL 24 jam), bukan localStorage
- Public API (cart/checkout) terpisah rate-limit dan CSRF dari dashboard API
- Invoice number: `INV-YYYYMM-NNNNN` via `financial_sequences` type baru
- Partial payment didukung: `invoice.paid_amount < total` → status `partial` (piutang aktif)
- Source tabel existing (orders, donations, event_registrations) tidak dihapus — tetap ada sebagai detail, invoice sebagai header universal

**6 tabel baru:** `carts`, `cart_items`, `invoices`, `invoice_items`, `invoice_payments`, `installment_plans`, `installment_schedules`

## Arsitektur Direktori Publik (Anggota, Pesantren, Usaha, Statistik)
> Detail lengkap: **`docs/arsitektur-direktori-publik.md`**

Empat halaman front-end publik yang menampilkan data IKPM kepada pengunjung.
Semua masuk route group `(public)/[tenant]/`, tidak butuh login.

**Empat halaman:**
- `/{slug}/anggota` — direktori anggota: grid kartu + popup detail
- `/{slug}/pesantren` + `/{slug}/pesantren/[id]` — arsip pesantren + detail
- `/{slug}/usaha` + `/{slug}/usaha/[id]` — direktori usaha anggota + detail
- `/{slug}/statistik` — dashboard statistik anggota, pesantren, usaha

**Aturan visibilitas data (dikunci, tidak boleh dilanggar):**
- `nik`, `birthDate` (tanggal+bulan), detail alamat (kecamatan/desa/jalan) → **tidak pernah ditampilkan**
- HP/WA/Email anggota → tampil hanya jika `contacts.is_*_public = true` (pilihan anggota)
- HP/WA/Email pesantren → tampil hanya jika `contacts.is_*_public = true` pada `contactId` pesantren
- HP/WA/Email usaha → tampil hanya jika `contacts.is_*_public = true` pada `contactId` usaha
- `hpPimpinan` di pesantren → **tidak pernah ditampilkan** (nomor pribadi, tidak ada toggle)
- `revenue` usaha → **tidak pernah ditampilkan** (finansial sensitif meski berupa range)
- Social media → selalu tampil publik jika diisi (tidak ada toggle per-platform)
- Domisili → tampil hanya 2 level: provinsi + kabupaten/kota (bukan kecamatan/desa)

**Scope query:**
Semua query WAJIB JOIN `tenant_memberships WHERE tenant_id = {tenantId}`.
Direktori menampilkan anggota cabang ini, bukan lintas cabang.

**Popup anggota:**
Lazy fetch via `GET /api/member-public/[id]?slug=` saat Dialog dibuka.
Endpoint publik (no auth), scope check via tenant_memberships.

## Arsitektur Login Universal (Front-end Publik)
> Detail lengkap: **`docs/arsitektur-login-universal.md`**
> Alur akun, 3 level akses, aktivasi akun login: **`docs/arsitektur-akun.md`**
