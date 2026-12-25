# Arsitektur: Modul Donasi / Infaq

## Validasi item donasi publik (2026-12-26)
Satu aturan `apps/web/lib/donation-item.server.ts` dipakai `addToCartAction` dan `checkoutAction`: campaign `active` dan
dalam rentang tanggal; minimal Rp 10.000 (`lib/donation-rules.ts`); `default_amount` = nominal terkunci; nama dan harga
qurban (hewan ÷ patungan + biaya sembelih) dari server; tiap donasi baris keranjang sendiri, jumlah 1; keranjang publik
hanya menerima produk dan donasi.

## Pencatatan pengurus, biaya sembelih, penyaluran (2026-12-26)

Berlaku menggantikan isi § 5, § 13a (Jalur A), § 15d bila berbeda.

- Input donasi pengurus (menu Donasi dan Keuangan → Pemasukan) membuat **tagihan** (`source_type='manual'`, item
  donasi ber-`itemId` campaign) + pembayaran `submitted` — `lib/manual-donation.server.ts`. Konfirmasi memakai inti
  verifikasi yang sama dengan donasi publik. Tabel `donations` **tidak ditulis lagi**; data lama tetap bisa
  dikonfirmasi/dibatalkan dari menu Donasi (tidak dari Billing).
- Biaya sembelih = baris tagihan `custom` terpisah → pendapatan organisasi, tidak ikut "terkumpul".
- Penyaluran: Keuangan → Pengeluaran → "Penyaluran Donasi" per campaign → setujui → bayar → debit Dana Titipan.
- **Belum ada:** stok dan peserta qurban (slot tidak berkurang saat dibayar) — sesi pengembangan qurban.
  Bagian § 11b/§ 15/§ 16 soal itu adalah rancangan, bukan kode.

## Status
> **Audit 2026-12-26:** ada selisih dengan kode (terutama qurban) — lihat `docs/audit-donasi-2026-12.md` § 5.
> **IMPLEMENTED** — modul sudah dibangun dan berjalan. Update dokumen ini setiap ada perubahan arsitektur.

---

## 0. Konsep Utama

Modul Donasi adalah fitur untuk organisasi menghimpun dana dari anggota maupun publik.
Berbeda dari Modul Toko (transaksi barang), Donasi adalah **nirlaba** — ada kampanye, ada laporan, ada sertifikat.

**Empat entitas utama:**
```
campaign_categories → klasifikasi campaign (Sosial, Kesehatan, Pendidikan, dll)
campaigns           → program penggalangan dana (dengan target, periode, kategori, SEO)
donations           → satu record donatur per transaksi (identitas + relasi campaign)
payments            → pembayaran universal (source_type='donation') — nominal + status + konfirmasi
```

**Donatur bisa:**
- Anggota yang login (`member_id` terisi)
- Publik tanpa akun (`member_id` null, isi nama/email/phone manual)
- Anonim (nama disembunyikan di laporan publik, `is_anonymous = true`)

**Donasi tanpa campaign:** `campaign_id = null` → ditampilkan sebagai "Donasi Umum".

---

## 1. Kategori Campaign

Kategori campaign adalah entitas terpisah (tabel `campaign_categories`), bisa di-CRUD oleh admin.
Contoh: Sosial, Kesehatan, Pendidikan, Infrastruktur, Kemanusiaan, Lingkungan.

**Berbeda dari `campaignType`** (enum tetap): `campaignType` adalah jenis syariat donasi,
`categoryId` adalah klasifikasi program untuk filter dan navigasi.

| Field | Tipe | Keterangan |
|-------|------|------------|
| `campaignType` | enum (donasi/zakat/wakaf/qurban) | Jenis syariat — hardcoded |
| `categoryId` | FK → campaign_categories | Tema program — fleksibel, admin bisa tambah |

---

## 2. Schema Database

### 2a. Tabel `campaign_categories`

```sql
id         UUID        PK DEFAULT gen_random_uuid()
name       TEXT        NOT NULL
slug       TEXT        NOT NULL UNIQUE
sort_order INTEGER     NOT NULL DEFAULT 0
created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
```

CRUD oleh admin di `/donasi/kategori`. Guard: tidak bisa dihapus jika masih ada campaign.

---

### 2b. Tabel `campaigns`

```sql
id               UUID        PK
slug             TEXT        NOT NULL UNIQUE    -- URL publik: /{tenant}/donasi/{slug}
title            TEXT        NOT NULL
description      TEXT                           -- HTML dari Tiptap (nullable)
category_id      UUID        → campaign_categories.id ON DELETE SET NULL
campaign_type    TEXT        NOT NULL DEFAULT 'donasi'
                             CHECK IN ('donasi','zakat','wakaf','qurban')
target_amount    NUMERIC(15,2)                  -- null = tanpa target
collected_amount NUMERIC(15,2) NOT NULL DEFAULT 0  -- di-update atomic saat konfirmasi
cover_id         UUID        → media.id ON DELETE SET NULL
status           TEXT        NOT NULL DEFAULT 'draft'
                             CHECK IN ('draft','active','closed','archived')
starts_at        TIMESTAMPTZ                    -- null = langsung aktif
ends_at          TIMESTAMPTZ                    -- null = tanpa deadline
show_donor_list  BOOLEAN     NOT NULL DEFAULT true
show_amount      BOOLEAN     NOT NULL DEFAULT true

-- SEO (untuk halaman publik campaign)
meta_title       TEXT
meta_desc        TEXT
og_title         TEXT
og_description   TEXT
og_image_id      UUID        → media.id ON DELETE SET NULL
twitter_card     TEXT        DEFAULT 'summary_large_image'
                             CHECK IN ('summary','summary_large_image')
focus_keyword    TEXT
canonical_url    TEXT
robots           TEXT        NOT NULL DEFAULT 'index,follow'
                             CHECK IN ('index,follow','noindex','noindex,nofollow')
schema_type      TEXT        NOT NULL DEFAULT 'WebPage'
structured_data  JSONB

created_by       UUID        → officers.id ON DELETE SET NULL
created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()
updated_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()
```

**`collected_amount` update pattern:**
```typescript
// Atomic increment — bukan read-then-write
await db.update(schema.campaigns).set({
  collectedAmount: sql`collected_amount + ${String(amount)}`,
  updatedAt: new Date(),
}).where(eq(schema.campaigns.id, campaignId));
```

---

### 2c. Tabel `donations`

```sql
id               UUID        PK
donation_number  TEXT        NOT NULL UNIQUE    -- DON-YYYYMM-NNNNN
campaign_id      UUID        → campaigns.id ON DELETE SET NULL (null = donasi umum)
donation_type    TEXT        NOT NULL DEFAULT 'donasi'
                             CHECK IN ('donasi','zakat','wakaf','qurban')
member_id        UUID        → public.members.id ON DELETE SET NULL (null = publik)
donor_name       TEXT        NOT NULL
donor_phone      TEXT
donor_email      TEXT
donor_message    TEXT
is_anonymous     BOOLEAN     NOT NULL DEFAULT false
certificate_url  TEXT                           -- URL PDF sertifikat di MinIO
certificate_sent_at TIMESTAMPTZ
created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()
updated_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()
```

**Catatan:** Amount, status, dan bukti bayar ada di tabel `payments` (bukan embedded di donations).
Relasi: `payments.source_type = 'donation'`, `payments.source_id = donations.id`.

---

### 2d. Tabel `payments` (universal — bukan khusus donasi)

```sql
source_type    TEXT  -- 'donation' | 'order' | 'invoice' | 'manual'
source_id      UUID  -- FK polymorphic → donations.id (jika source_type='donation')
amount         NUMERIC(15,2)
unique_code    INTEGER DEFAULT 0   -- 3 digit random, hanya untuk transfer
method         TEXT   -- 'cash' | 'transfer' | 'qris'
status         TEXT   -- 'pending' | 'submitted' | 'paid' | 'cancelled'
confirmed_by   UUID   → public auth user
confirmed_at   TIMESTAMPTZ
transaction_id UUID   → transactions.id (jurnal keuangan)
```

---

### 2e. Tabel `donation_sequences`

```sql
id      UUID    PK
year    INTEGER NOT NULL
month   INTEGER NOT NULL
counter INTEGER NOT NULL DEFAULT 0
UNIQUE (year, month)
```

Format nomor: `DON-YYYYMM-NNNNN`
Generator: `generateDonationNumber(tenantDb)` — atomic SELECT FOR UPDATE per bulan.

---

## 3. Alur Payment & Akuntansi

### Unique Code
Hanya untuk metode `transfer` (bukan cash/qris):
```
total_amount = amount + unique_code
Contoh: donasi Rp 100.000 + kode 234 → transfer Rp 100.234
```
Tujuan: memudahkan identifikasi transfer di mutasi bank rekening.

### Alur Status

```
payments.status:
  pending     → donasi baru diinput admin, belum ada bukti
  submitted   → cash otomatis submitted (tidak perlu bukti)
  paid        → admin konfirmasi
  cancelled   → dibatalkan
```

### Saat Konfirmasi (`confirmDonationAction`)

1. `payments.status = 'paid'`, set `confirmed_by`, `confirmed_at`
2. Cari akun dari `settings.account_mappings` (key `'account_mappings'`, group `'keuangan'`):
   - `cash_default` atau `bank_default` → akun Kas
   - `dana_titipan` → akun Dana Titipan (liability, kode 2200)
3. `recordIncome(tenantDb, { cashAccountId, incomeAccountId: dana_titipan, amount })`
   → jurnal: **Debit Kas / Kredit Dana Titipan**
4. Atomic increment `campaigns.collected_amount` (jika ada campaign)

**Alasan Dana Titipan (bukan Pendapatan langsung):**
Donasi adalah amanah — uang belum bisa diakui sebagai pendapatan sampai disalurkan.
Dana Titipan adalah liabilitas (hutang kepada donatur/penerima manfaat).

**Dependency:** Jika mapping akun belum dikonfigurasi (`dana_titipan = null`),
konfirmasi gagal dengan pesan "Atur di Keuangan → Akun → Mapping".

---

## 4. Route Structure

```
app/(dashboard)/[tenant]/donasi/
├── layout.tsx                    → shell: DonasiNav + slot konten kanan
├── page.tsx                      → redirect ke /campaign
├── actions.ts                    → SEMUA server actions donasi
├── campaign/
│   ├── page.tsx                  → list campaign: tabel + search client-side
│   ├── new/page.tsx              → blank form (create-on-save, tidak pre-create)
│   └── [id]/
│       ├── page.tsx              → detail: progress bar + daftar donasi + DonationActions
│       └── edit/page.tsx         → CampaignForm lengkap
├── transaksi/
│   ├── page.tsx                  → semua donasi lintas campaign: tabel + search
│   ├── new/page.tsx              → input donasi manual oleh admin
│   └── [id]/page.tsx             → detail donasi: info + payment + bukti + TransaksiActions
└── kategori/
    └── page.tsx                  → CRUD inline kategori campaign
```

**Route publik** (tanpa auth, grup `(public)`):
```
app/(public)/[tenant]/donasi/
└── [slug]/page.tsx               → halaman campaign publik (belum diimplementasi)
```

---

## 5. Server Actions (`donasi/actions.ts`)

```typescript
// Campaign CRUD
createCampaignAction(slug, data: CampaignData)
  → validasi title + slug, insert campaigns, return campaignId
updateCampaignAction(slug, campaignId, data: CampaignData)
  → update semua field (termasuk SEO)
toggleCampaignStatusAction(slug, campaignId)
  → siklus: draft → active → closed → archived → draft
deleteCampaignAction(slug, campaignId)
  → blokir jika ada donasi (count > 0), hapus jika kosong

// Campaign Category CRUD
createCampaignCategoryAction(slug, { name, slug })
updateCampaignCategoryAction(slug, categoryId, { name, slug })
deleteCampaignCategoryAction(slug, categoryId)
  → blokir jika masih ada campaign yang pakai kategori ini

// Donasi
createDonationAction(slug, data: DonationData)
  → generate DON-YYYYMM-NNNNN + 620-PAY-YYYYMM-NNNNN
  → insert donations + insert payments
  → cash: payments.status = 'submitted' (tidak perlu bukti)
  → transfer: payments.status = 'pending' + unique_code
confirmDonationAction(slug, paymentId)
  → payments.status = 'paid'
  → recordIncome() → Debit Kas / Kredit Dana Titipan
  → atomic increment campaigns.collected_amount
cancelDonationAction(slug, donationId)
  → payments.status = 'cancelled' (hanya jika belum paid)
```

### Tipe Data

```typescript
type CampaignData = {
  slug, title, description?, categoryId?,
  campaignType: "donasi" | "zakat" | "wakaf" | "qurban",
  targetAmount?, coverId?, status,
  startsAt?, endsAt?, showDonorList, showAmount,
  // SEO
  metaTitle?, metaDesc?, ogTitle?, ogDescription?,
  ogImageId?, twitterCard?, focusKeyword?,
  canonicalUrl?, robots?, schemaType?,
}

type DonationData = {
  campaignId?, donationType, memberId?,
  donorName, donorPhone?, donorEmail?, donorMessage?,
  isAnonymous, amount, method, bankAccountRef?, qrisAccountRef?,
}
```

---

## 6. Komponen Client

```
components/donasi/
├── donasi-nav.tsx                     → sub-nav: Campaign, Transaksi, Kategori
├── campaign-form.tsx                  → form campaign lengkap:
│                                         - TiptapEditor (deskripsi)
│                                         - MediaPicker (cover)
│                                         - Combobox: Kategori + Jenis
│                                         - Input: slug, target, tanggal, toggle tampilan
│                                         - SeoPanel (meta, OG, advanced)
├── campaign-list-client.tsx           → tabel campaign + search client-side
│                                         CreateCampaignButton → navigate ke /new
├── campaign-category-manage-client.tsx → CRUD inline kategori:
│                                         tambah form, edit inline per baris, hapus (guard)
├── donation-actions.tsx               → tombol Eye/CheckCircle2/XCircle per donasi
│                                         confirm/cancel dengan useTransition + router.refresh
├── donation-form.tsx                  → form input donasi manual admin:
│                                         Combobox campaign + jenis + metode bayar
│                                         toggle anonim, field donatur
├── transaksi-list-client.tsx          → tabel transaksi + search
└── transaksi-actions.tsx              → confirm/cancel di halaman detail transaksi
```

---

## 7. Form Campaign — Detail Implementasi

### Layout
```
[Header sticky: ← Campaign | StatusBadge | Tombol Ubah Status | Simpan]

[Main — scroll]                    [Sidebar 288px]
  Judul (Input h-12)                 Kategori (Combobox)
  Slug (font-mono)                   ─────────────────
  Deskripsi (TiptapEditor)           Jenis (Combobox: donasi/zakat/wakaf/qurban)
  SeoPanel (accordion)               ─────────────────
                                     Gambar Cover (MediaPicker)
                                     ─────────────────
                                     Target Nominal (Input Rp)
                                     Tanggal Mulai (datetime-local)
                                     Tanggal Berakhir (datetime-local)
                                     ─────────────────
                                     Tampilan Publik:
                                       Toggle: Daftar donatur
                                       Toggle: Jumlah terkumpul
                                     ─────────────────
                                     [Hapus Campaign] (jika campaignId ada)
```

### Logika Tombol Status

| Status aktif | Tombol outline | Tombol primary |
|---|---|---|
| `draft` | "Aktifkan" | "Simpan" |
| `active` | "Tutup" | "Simpan" |
| `closed` | "Arsipkan" | "Simpan" |
| `archived` | "Jadikan Draft" | "Simpan" |

### Create vs Edit Mode
- `campaignId = null` → create mode: tombol "Buat Campaign", tidak ada Hapus/Ubah Status
- `campaignId = string` → edit mode: tombol "Simpan", ada Hapus + Ubah Status
- Redirect setelah create: `router.push(/${slug}/donasi/campaign/${id}/edit)`

### Slug Auto-generate
```typescript
const [slugEdited, setSlugEdited] = useState(false);
// Saat title berubah: if (!slugEdited) setSlug(toSlug(title))
// Saat user edit slug manual: setSlugEdited(true)
```

---

## 8. SEO Campaign

Campaign memiliki SEO penuh — identik dengan modul Produk dan Post.

| Field | Default | Keterangan |
|-------|---------|------------|
| `metaTitle` | "" | Title tag halaman publik |
| `metaDesc` | "" | Meta description |
| `ogTitle` | "" | Open Graph title (share medsos) |
| `ogDescription` | "" | Open Graph description |
| `ogImageId` | null | Gambar OG (dari Media Library) |
| `twitterCard` | `summary_large_image` | Twitter/X card type |
| `focusKeyword` | "" | Keyword untuk scoring SEO |
| `canonicalUrl` | "" | Canonical URL (opsional) |
| `robots` | `index,follow` | Robots directive |
| `schemaType` | `WebPage` | Schema.org type |
| `structuredData` | null | JSON-LD kustom |

**Schema.org options untuk campaign:** `WebPage`, `Event`, `DonateAction`

SeoPanel: `contentType="campaign"` — accordion di bawah TiptapEditor di main area.

---

## 9. Pembayaran Campaign

Rekening bank dan QRIS diambil dari `settings.payment` dengan kategori `donasi`.
Fallback ke `general` jika tidak ada rekening/QRIS berlabel `donasi`.

Lihat juga: **`CLAUDE.md` → Arsitektur Settings → Kategori Rekening & QRIS**.

---

## 10. Sertifikat Donasi (PDF)

> **Belum diimplementasi.** Dicatat untuk roadmap.

Template sederhana via Playwright:
```
[Logo Organisasi]
SERTIFIKAT DONASI
Nomor: DON-202604-00001

Diberikan kepada: [Nama Donatur]
Telah berdonasi sebesar: Rp [nominal]
untuk campaign: [nama campaign]
Jenis: [campaignType]

[Kota], [tanggal konfirmasi]
[Tanda tangan pengurus]
```

Pola: identik dengan PDF surat (`lib/letter-html.ts` → Playwright → MinIO).
Path MinIO: `/donations/{year}/{month}/{donation_number}.pdf`
URL disimpan di `donations.certificate_url`.

---

## 11. Halaman Publik Donasi

URL: `app/(public)/[tenant]/campaign/[slug]/page.tsx` — grup `(public)`, tanpa auth.

**✅ SELESAI. Alur implementasi berbeda dari desain awal — baca catatan berikut.**

### Alur Donasi Publik — SEKARANG (cart universal)

Form donasi menggunakan `addToCartAction(itemType:"donation", itemId:campaignId)` → `checkoutAction` → invoice.
**Tidak ada row baru di tabel `donations`** — tabel itu legacy.

Anonimitas: `notes = "Anonim"` di cart item → tersimpan di `invoice_items.description`.

Menampilkan:
- Judul + deskripsi + cover campaign
- Progress bar: `collected_amount / target_amount` + persentase (tampil meski tanpa target)
- Daftar donatur (jika `show_donor_list = true`): **wajib gabung dua sumber**
  - Legacy: `donations` INNER JOIN `payments` WHERE `status='paid'` → anonimitas dari `is_anonymous`
  - Cart-based (utama): `invoice_items` INNER JOIN `invoices` WHERE `itemType='donation' AND itemId=campaignId AND invoices.status='paid'` → anonimitas dari `description === "Anonim"`, nama dari `invoices.customerName`
  - Merge → sort by `createdAt` desc → limit 100
- Jumlah terkumpul (jika `show_amount = true`)
- Form donasi via cart universal (lihat `campaign-detail-client.tsx`)

**Meta tags** dari kolom SEO campaign (meta_title, og_title, og_image_id, dll).
Tidak perlu login. Jika sudah login → nama + phone + email terisi otomatis dari session.
Setelah add-to-cart → popup: "Donasi program lain?" Ya → `/campaign`, Tidak → express checkout langsung ke invoice (jika login) atau inline login form (jika belum login).

### Catatan `revalidate = 60`
Halaman di-cache 60 detik. Data donor baru bisa telat tampil hingga 1 menit setelah pembayaran dikonfirmasi. Ini diterima — bukan bug.

---

## 11b. Front-end Publik — CampaignCard + CampaignsSection + Halaman Arsip & Detail

> **Status**: Perencanaan selesai. Implementasi belum dimulai.

---

### Prinsip Utama: Satu Alur Universal

Donasi menggunakan **alur cart universal** — identik dengan Toko. Tidak ada alur
pembayaran terpisah untuk donasi.

```
Donasi Reguler (donasi/zakat/wakaf):
  Detail page → pilih nominal (chips + custom) → add to cart
  → checkout → bayar → admin konfirmasi → recordIncome (Dana Titipan)

Donasi Qurban:
  Detail page → pilih hewan (= variasi) → isi atas nama (= notes) → add to cart
  → checkout → bayar → admin konfirmasi → assign slot patungan → Dana Titipan
```

**Qurban = campaign dengan variasi hewan** — persis seperti produk dengan variasi ukuran/warna.
`qurban_animals` adalah tabel variasi. `atas_nama` masuk ke `cart_item.notes`.
Slot patungan sapi di-assign saat admin konfirmasi pembayaran (bukan saat cart).

```typescript
// Donasi reguler
addToCartAction(slug, {
  itemType:  "donation",
  itemId:    campaign.id,
  name:      campaign.title,
  unitPrice: nominal,       // yang dipilih user dari chips/custom
});

// Qurban (hewan = variasi)
addToCartAction(slug, {
  itemType:  "donation",
  itemId:    qurbanAnimal.id,   // ID variasi hewan, bukan campaign
  name:      `Qurban ${labelHewan} — ${campaign.title}`,
  unitPrice: pricePerSlot + slaughterFee,
  notes:     `Atas nama: ${atasNama}`,
});
```

---

### URL Publik

```
/{slug}/campaign                          → arsip semua campaign aktif
/{slug}/campaign?type={campaignType}      → filter by tipe (donasi/zakat/wakaf/qurban)
/{slug}/campaign?category={categorySlug}  → filter by kategori
/{slug}/campaign/kategori/{categorySlug}  → dedicated category archive
/{slug}/campaign/{campaignSlug}           → detail + form donasi/qurban
```

> **Catatan URL**: `/{slug}/campaign` bukan `/{slug}/donasi` — karena `/donasi` sudah
> dipakai dashboard admin. Pattern sama dengan `/produk` (bukan `/toko`).
> `nav-menu.ts` case `"donasi"` sudah di-update ke `/campaign`.

---

### CampaignCardData

```typescript
// lib/campaign-card-templates.ts (file baru)
export type CampaignCardData = {
  id:              string;
  title:           string;
  slug:            string;
  description:     string | null;
  campaignType:    "donasi" | "zakat" | "wakaf" | "qurban";
  coverUrl:        string | null;
  coverVariants?:  Record<string, string> | null;
  categoryName:    string | null;
  targetAmount:    string | null;    // null = tanpa target
  collectedAmount: string;
  progressPercent: number | null;    // pre-computed, null jika tanpa target
  endsAt:          string | null;    // ISO string
  isRecurring:     boolean;
};

export const CAMPAIGN_CARD_VARIANTS = ["grid", "list", "ringkas"] as const;
export type CampaignCardVariant = typeof CAMPAIGN_CARD_VARIANTS[number];

export const CAMPAIGN_TYPE_LABELS: Record<string, string> = {
  donasi: "Donasi",
  zakat:  "Zakat",
  wakaf:  "Wakaf",
  qurban: "Qurban",
};
```

---

### Card Variants

| Variant | Deskripsi | Dipakai di |
|---------|-----------|------------|
| `grid` | Cover (aspect-video) + badge tipe + judul + progress bar + sisa hari | Design 1, Design 2 (kecil) |
| `list` | Horizontal: thumbnail kecil + judul + progress mini + badge tipe | Design 3 |
| `ringkas` | Cover + judul + progress bar tipis saja | Design 2 (featured inline) |

**Progress bar** hanya tampil jika `targetAmount != null`. Qurban tidak punya progress bar
(targetnya adalah stok hewan, bukan uang — sudah tampil di detail page).

---

### Section Designs

```typescript
// lib/campaigns-section-designs.ts (file baru)
export type CampaignsSectionData = {
  title:        string;
  count:        number;          // default 6
  categoryId:   string | null;
  campaignType: "donasi" | "zakat" | "wakaf" | "qurban" | null; // null = semua tipe
};

export const CAMPAIGNS_SECTION_DESIGN_IDS = ["1", "2", "3"] as const;

// Design 1 — Grid Donasi
// 3 kolom campaign-card-grid, cocok untuk semua tipe campaign

// Design 2 — Campaign Unggulan
// 1 campaign terbaru besar (inline: cover kiri, info+progress kanan) + 2 card grid kecil

// Design 3 — Daftar Donasi (Compact)
// List vertikal campaign-card-list, cocok untuk widget sidebar atau section sempit
```

**Filter di section** bisa berdasarkan:
- `categoryId` — kategori campaign (Sosial, Kesehatan, dll)
- `campaignType` — jenis (donasi/zakat/wakaf/qurban)
- `null` — semua campaign aktif

---

### Integrasi Landing Page

Tambah `"campaigns"` ke `SECTION_TYPES` di `lib/page-templates.ts`:

```typescript
// lib/page-templates.ts
export const SECTION_TYPES = [
  "hero", "posts", "products", "events", "campaigns", "gallery", "about_text",
] as const;

// Default data untuk section campaigns
campaigns: { title: "Donasi & Infaq", count: 6, categoryId: null, campaignType: null }
```

Di `landing-template.tsx`:
```typescript
case "campaigns": return <CampaignsSection data={...} variant={...} tenantClient={...} tenantSlug={...} />;
```

Di section editor (`website/page/[id]/edit`): tambah design picker untuk campaigns.

---

### Halaman Arsip Campaign

```
app/(public)/[tenant]/campaign/
├── page.tsx                              → arsip utama (semua campaign aktif)
├── kategori/
│   └── [categorySlug]/page.tsx          → arsip per kategori
└── [campaignSlug]/page.tsx              → detail + form donasi/qurban (sudah ada, perlu refactor)
```

**Archive `page.tsx`**: filter chips (tipe + kategori), grid 3 kolom, pagination.
**Query params**: `?type=qurban`, `?category=sosial`, `?page=2`

---

### Halaman Detail Campaign — Dua Mode UI

Server component fetch campaign → pass ke `CampaignDetailClient` (client component).

**Mode 1: Campaign Reguler (donasi/zakat/wakaf)**

```
┌─────────────────────────────────────────────┐
│  [Cover campaign]                           │
│  Judul Campaign                Badge Tipe   │
│  Progress bar (jika ada target)             │
│  Deskripsi                                  │
├─────────────────────────────────────────────┤
│  [Sticky sidebar kanan]                     │
│  Pilih Nominal:                             │
│  [Rp 10K] [Rp 25K] [Rp 50K] [Rp 100K]     │  ← dari settings.donation_config
│  [Nominal lain: Rp ____________]            │
│                                             │
│  Nama Donatur: [________________]           │  ← pre-fill jika login
│  Pesan (opsional): [____________]           │
│  [ ] Sembunyikan nama (anonim)              │
│                                             │
│  [+ Tambah ke Keranjang]                    │
└─────────────────────────────────────────────┘
```

**Mode 2: Campaign Qurban (qurban)**

```
┌─────────────────────────────────────────────┐
│  [Cover campaign]                           │
│  Qurban 1446 H / 2025 M      Badge Qurban  │
│  Deskripsi                                  │
├─────────────────────────────────────────────┤
│  [Sticky sidebar kanan]                     │
│  Pilih Hewan:  ← cards seperti variasi     │
│  ┌──────────┐ ┌──────────┐ ┌──────────┐   │
│  │🐑 Domba  │ │🐐 Kambing│ │🐄 Sapi   │   │
│  │Rp 2,5jt  │ │Rp 1,8jt  │ │Patungan 7│   │
│  │Stok: 8   │ │Stok: 3   │ │Rp 2,1jt/org│ │
│  └──────────┘ └──────────┘ └──────────┘   │
│                                             │
│  Atas Nama (Shohibul Qurban):               │
│  [________________________________]         │
│  [ ] Atas nama saya sendiri                 │
│                                             │
│  Biaya Penyembelihan: Rp XXX                │
│  Total: Rp XXX                              │
│                                             │
│  [+ Tambah ke Keranjang]                    │
└─────────────────────────────────────────────┘
```

**Perbedaan hanya di pilihan nominal/hewan** — aksi akhir sama: `addToCartAction`.

---

### CampaignDetailClient — Komponen Shared

```typescript
// components/donasi/public/campaign-detail-client.tsx
type Props = {
  campaign:      CampaignDetailData;
  qurbanAnimals: QurbanAnimalData[];    // kosong jika bukan qurban
  slaughterFees: { domba: number; kambing: number; sapi: number };
  recommendedAmounts: number[];         // dari settings, untuk campaign reguler
  defaultName:   string;               // pre-fill dari session
  tenantSlug:    string;
  session:       { userId: string } | null;
};
```

Mode ditentukan dari `campaign.campaignType === "qurban"` — bukan dua komponen berbeda.

---

### Refactor QurbanOrderForm yang Sudah Ada

`QurbanOrderForm` (sudah dibuat) harus **diganti** dengan bagian dari `CampaignDetailClient`.
Hapus file `qurban-order-form.tsx` saat implementasi, integrasikan ke dalam satu komponen.

Keuntungan: satu komponen untuk semua tipe campaign, lebih mudah maintain.

---

### Fetch Layer CampaignsSection

```typescript
async function fetchCampaigns(
  tenantClient: TenantDb,
  data: CampaignsSectionData,
  tenantSlug: string,
): Promise<CampaignCardData[]> {
  const { db, schema } = tenantClient;

  const clauses = [
    eq(schema.campaigns.status, "active"),
    ...(data.categoryId    ? [eq(schema.campaigns.categoryId,    data.categoryId)]    : []),
    ...(data.campaignType  ? [eq(schema.campaigns.campaignType,  data.campaignType)]  : []),
  ];

  const rows = await db
    .select({ id, title, slug, description, campaignType, coverId,
              targetAmount, collectedAmount, endsAt, categoryName, isRecurring })
    .from(schema.campaigns)
    .leftJoin(schema.campaignCategories, ...)
    .where(and(...clauses))
    .orderBy(desc(schema.campaigns.createdAt))
    .limit(data.count ?? 6);

  // Resolve cover URLs
  // Pre-compute progressPercent
  return rows.map(r => ({
    ...r,
    progressPercent: r.targetAmount
      ? Math.round((parseFloat(r.collectedAmount) / parseFloat(r.targetAmount)) * 100)
      : null,
    coverUrl: /* resolveMediaUrl(r.coverId) */,
  }));
}
```

---

### Urutan Implementasi

```
Phase C — CampaignCard + CampaignsSection + Halaman Publik

Step C1: lib/campaign-card-templates.ts
  - CampaignCardData type
  - CAMPAIGN_CARD_VARIANTS

Step C2: lib/campaigns-section-designs.ts
  - CampaignsSectionData type
  - CAMPAIGNS_SECTION_DESIGN_IDS + design registry

Step C3: Tambah "campaigns" ke lib/page-templates.ts
  - SECTION_TYPES, SECTION_LABELS, SECTION_DEFAULTS
  - landing-template.tsx case

Step C4: CampaignCard (3 variant)
  - components/website/public/campaign-cards/campaign-card.tsx
  - campaign-card-grid.tsx + campaign-card-list.tsx + campaign-card-ringkas.tsx

Step C5: CampaignsSection (3 design)
  - components/website/public/sections/campaigns/campaigns-section.tsx
  - campaigns-design-1.tsx + campaigns-design-2.tsx + campaigns-design-3.tsx

Step C6: Archive pages
  - app/(public)/[tenant]/campaign/page.tsx — refactor dari yang sudah ada
  - app/(public)/[tenant]/campaign/kategori/[categorySlug]/page.tsx
  - Filter: ?type= + ?category=

Step C7: Detail page + CampaignDetailClient
  - Refactor app/(public)/[tenant]/campaign/[slug]/page.tsx
  - Ganti QurbanOrderForm dengan CampaignDetailClient unified
  - Mode reguler: nominal chips + custom input + addToCartAction
  - Mode qurban: hewan cards (= variasi) + atasNama + addToCartAction
  - Sapi patungan: unitPrice = price/split + slaughterFee, notes = "Atas nama: X"

Step C8: Section editor
  - Tambah campaigns ke section editor di /website/page/[id]/edit
  - Filter picker: kategori + tipe campaign
```

---

## 12. Donasi Rutin (Recurring) — Perencanaan

> **Status**: Belum diimplementasi. Dokumen ini adalah perencanaan lengkap.

---

### 12a. Konsep

Donasi rutin adalah **komitmen berlangganan** dari anggota — mereka mendaftar satu kali
dan sistem mengingatkan (atau menagih) setiap periode secara otomatis.

```
Admin buat campaign "Donasi Jumat Berkah" (is_recurring = true)
  → tentukan interval: mingguan / bulanan / tahunan
  → tentukan pilihan nominal: [Rp 10.000, Rp 25.000, Rp 50.000, Rp 100.000]

Anggota buka front-end dashboard → pilih campaign → subscribe
  → pilih nominal dari pilihan yang admin buat
  → sistem simpan subscription: next_due_at = sekarang + interval

Setiap periode (cron harian):
  → cari subscription yang due hari ini
  → generate draft donation + kirim reminder ke anggota (WA/email)
  → anggota klik link → konfirmasi bayar seperti biasa
```

**Model: reminder-based, bukan auto-debit.**
Auto-debit membutuhkan integrasi rekening bank atau payment gateway recurring.
Sistem jalakarta menggunakan konfirmasi manual → reminder adalah pilihan yang realistis.
Auto-debit bisa ditambahkan di fase berikutnya jika gateway mendukung.

---

### 12b. Keputusan Desain yang Dikunci

| Keputusan | Pilihan | Alasan |
|-----------|---------|--------|
| Siapa yang bisa subscribe | Anggota IKPM saja | Perlu identitas untuk notifikasi + riwayat |
| Nominal | Dari pilihan admin (tidak bebas) | Lebih mudah dikelola + analitik yang bersih |
| Interval | Mingguan / Bulanan / Tahunan | Cukup untuk kebutuhan umum |
| Billing model | Reminder-based | Tidak butuh gateway recurring |
| Jika anggota tidak bayar | Lanjut cycle berikutnya | Tidak suspend — ini donasi, bukan langganan SaaS |
| Cancel subscription | Kapan saja oleh anggota | Self-service di dashboard |

---

### 12c. Perubahan Schema

#### Perubahan `campaigns` — tambah kolom recurring

```sql
ALTER TABLE "{s}".campaigns
  ADD COLUMN IF NOT EXISTS is_recurring       BOOLEAN     NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS recurring_interval TEXT        -- 'weekly' | 'monthly' | 'yearly' | null
                                               CHECK (recurring_interval IN ('weekly','monthly','yearly')),
  ADD COLUMN IF NOT EXISTS recurring_amounts  JSONB;      -- [10000, 25000, 50000, 100000]
```

**Drizzle:**
```typescript
isRecurring:        boolean("is_recurring").notNull().default(false),
recurringInterval:  text("recurring_interval", { enum: ["weekly","monthly","yearly"] }),
recurringAmounts:   jsonb("recurring_amounts").$type<number[]>(),
```

**Aturan:**
- `is_recurring = true` → `recurringInterval` wajib diisi
- `recurringAmounts` = pilihan nominal yang admin tentukan (bukan rekomendasi global)
- Campaign recurring tidak punya `defaultAmount` atau `targetAmount` — tidak relevan

---

#### Tabel baru `donation_subscriptions`

```sql
CREATE TABLE "{s}".donation_subscriptions (
  id           UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  campaign_id  UUID        NOT NULL REFERENCES "{s}".campaigns(id) ON DELETE CASCADE,
  member_id    UUID        NOT NULL REFERENCES public.members(id) ON DELETE CASCADE,
  amount       NUMERIC(15,2) NOT NULL,         -- nominal yang dipilih anggota
  interval     TEXT        NOT NULL
               CHECK (interval IN ('weekly','monthly','yearly')),
  status       TEXT        NOT NULL DEFAULT 'active'
               CHECK (status IN ('active','paused','cancelled')),
  next_due_at  TIMESTAMPTZ NOT NULL,           -- kapan reminder berikutnya dikirim
  last_paid_at TIMESTAMPTZ,                    -- terakhir kali donasi dikonfirmasi
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (campaign_id, member_id)              -- satu anggota satu subscription per campaign
);

CREATE INDEX idx_subscriptions_next_due ON "{s}".donation_subscriptions(next_due_at)
  WHERE status = 'active';
CREATE INDEX idx_subscriptions_member   ON "{s}".donation_subscriptions(member_id);
```

---

#### Perubahan `donations` — link ke subscription

```sql
ALTER TABLE "{s}".donations
  ADD COLUMN IF NOT EXISTS subscription_id UUID
    REFERENCES "{s}".donation_subscriptions(id) ON DELETE SET NULL;
```

Setiap donasi yang di-generate dari subscription akan punya `subscription_id` terisi.
Donasi manual / one-time tetap `subscription_id = null`.

---

### 12d. Alur Subscription Anggota

```
[Front-end: /{slug}/campaign/{campaignSlug}]

Halaman campaign recurring:
  → Tampil pilihan nominal dari campaign.recurring_amounts
  → Tampil interval (mis. "Setiap Bulan")
  → Tombol "Subscribe Donasi Bulanan"

Anggota klik Subscribe:
  → Pilih nominal dari list (chip selection)
  → Konfirmasi: "Anda akan menerima reminder donasi setiap bulan sebesar Rp 50.000"
  → createSubscriptionAction() → INSERT donation_subscriptions
    - next_due_at = NOW() + interval (mis. +1 bulan)
    - status = 'active'
  → Tampil: "Berhasil berlangganan! Reminder pertama akan dikirim pada {next_due_at}"
```

---

### 12e. Alur Reminder (Cron Job)

```
Cron: setiap hari jam 07.00 WIB
→ Jalankan: generateRecurringDonationsJob(slug)

Untuk setiap subscription WHERE status='active' AND next_due_at <= NOW():
  1. Generate draft donation:
     INSERT donations { campaignId, memberId, amount, subscriptionId, status='pending' }
     INSERT payments { sourceType='donation', sourceId=donationId, status='pending' }

  2. Kirim reminder ke anggota:
     → WhatsApp (jika add-on aktif): "Halo {nama}, saatnya donasi rutin Anda untuk
       {campaign.title} sebesar Rp {amount}. Klik: {link konfirmasi}"
     → Email (jika SMTP dikonfigurasi): sama

  3. Update subscription:
     next_due_at = next_due_at + interval
     (contoh: jika monthly, tambah 1 bulan dari next_due_at lama)

Anggota klik link → halaman konfirmasi bayar
  → Pilih metode bayar → bayar → upload bukti
  → Admin konfirmasi → status donation = 'paid', subscription.last_paid_at = NOW()
```

**Toleransi keterlambatan**: jika anggota tidak bayar, reminder tetap dikirim lagi di periode
berikutnya. Tidak ada penalti, tidak ada suspend — ini donasi, bukan tagihan wajib.

---

### 12f. Dashboard Anggota — Manage Subscriptions

Route: `/{slug}/akun/subscriptions`

```
┌─────────────────────────────────────────────────────┐
│  Donasi Rutin Saya                                  │
├─────────────────────────────────────────────────────┤
│  📅 Donasi Jumat Berkah                              │
│  Rp 50.000 / Bulan                                  │
│  Reminder berikutnya: 1 Juni 2026                   │
│  Status: Aktif                          [Batalkan]  │
├─────────────────────────────────────────────────────┤
│  📅 Infaq Pendidikan                                │
│  Rp 25.000 / Mingguan                               │
│  Reminder berikutnya: Jumat, 16 Mei 2026            │
│  Status: Aktif                          [Batalkan]  │
└─────────────────────────────────────────────────────┘
```

**Actions:**
- Cancel → `cancelSubscriptionAction` → status = 'cancelled'
- Pause (opsional fase 2) → status = 'paused', system skip reminder

---

### 12g. Admin View — Subscriber per Campaign

Di halaman detail campaign recurring, tab tambahan "Subscriber":

```
Campaign: Donasi Jumat Berkah
Total Subscriber Aktif: 42 orang
Total Terkumpul Bulan Ini: Rp 1.750.000

┌────────────────┬──────────┬────────────┬────────────┬──────────┐
│ Nama Anggota   │ Nominal  │ Interval   │ Terakhir   │ Status   │
├────────────────┼──────────┼────────────┼────────────┼──────────┤
│ Ahmad Fauzi    │ Rp 50K   │ Bulanan    │ 1 Mei 2026 │ Aktif    │
│ Budi Santoso   │ Rp 25K   │ Mingguan   │ 8 Mei 2026 │ Aktif    │
│ ...            │          │            │            │          │
└────────────────┴──────────┴────────────┴────────────┴──────────┘
```

---

### 12h. CampaignForm — Perubahan untuk Recurring

Saat `is_recurring = true`, sidebar tampil section **Konfigurasi Rutin**:

```
┌─────────────────────────────────────────────────────┐
│  Donasi Rutin  [✓]                                  │
│                                                     │
│  Interval:                                          │
│  ○ Mingguan  ● Bulanan  ○ Tahunan                   │
│                                                     │
│  Pilihan Nominal:                                   │
│  [Rp 10.000 ✕] [Rp 25.000 ✕] [Rp 50.000 ✕]        │
│  [+ Tambah nominal]                                 │
│                                                     │
│  Maksimal 4 pilihan nominal                         │
└─────────────────────────────────────────────────────┘
```

Field yang disembunyikan untuk campaign recurring:
- Target Nominal (tidak relevan)
- Nominal Tetap (tidak relevan — user pilih dari list)
- Konfigurasi Qurban (bukan qurban)

---

### 12i. Server Actions Baru

```typescript
// createSubscriptionAction — anggota subscribe
createSubscriptionAction(slug, { campaignId, memberId, amount, interval })
  → validasi: campaign is_recurring=true, amount in recurring_amounts
  → INSERT donation_subscriptions, next_due_at = NOW() + interval
  → return { subscriptionId, nextDueAt }

// cancelSubscriptionAction — anggota cancel
cancelSubscriptionAction(slug, subscriptionId)
  → validasi: subscription.memberId === current user
  → UPDATE status = 'cancelled'

// generateRecurringDonationsJob — dipanggil cron
generateRecurringDonationsJob(slug)
  → SELECT subscriptions WHERE status='active' AND next_due_at <= NOW()
  → Untuk tiap subscription: INSERT donation + INSERT payment + kirim notif
  → UPDATE next_due_at += interval

// getMySubscriptionsAction — dashboard anggota
getMySubscriptionsAction(slug, memberId)
  → SELECT dengan JOIN campaigns
```

---

### 12j. Integrasi Notifikasi

| Channel | Trigger | Isi Pesan |
|---------|---------|-----------|
| WhatsApp | Reminder H-0 | "Saatnya donasi {campaign.title} sebesar Rp {amount}" + link |
| Email | Reminder H-0 | Sama + tombol konfirmasi |
| WhatsApp | Konfirmasi terima | "Terima kasih atas donasi Anda 🙏" |

**Dependency**: Add-on WhatsApp harus aktif untuk notifikasi WA.
Jika tidak ada add-on WA dan tidak ada SMTP → reminder tidak terkirim (silent fail, bukan error).

---

### 12k. Urutan Implementasi

```
Phase R — Donasi Rutin
  Step R1: Schema
    - Kolom is_recurring, recurring_interval, recurring_amounts di campaigns
    - Tabel donation_subscriptions
    - Kolom subscription_id di donations

  Step R2: CampaignForm
    - Toggle is_recurring + section konfigurasi rutin
    - Input pilihan nominal (max 4, sama dengan recommendation chips)

  Step R3: Front-end subscribe
    - Halaman campaign recurring: pilih nominal + tombol subscribe
    - createSubscriptionAction

  Step R4: Dashboard anggota
    - /{slug}/akun/subscriptions — list + cancel
    - getMySubscriptionsAction + cancelSubscriptionAction

  Step R5: Admin view
    - Tab subscriber di halaman detail campaign recurring
    - Stats: total subscriber, terkumpul bulan ini

  Step R6: Cron reminder
    - generateRecurringDonationsJob (dipanggil via cron API route atau external scheduler)
    - Integrasi WhatsApp/email notification

  Step R7: Riwayat donasi rutin
    - Di /{slug}/akun/transaksi, filter by subscription
    - Badge "Rutin" di samping nomor donasi
```

---

## 13. Integrasi dengan Modul Lain

| Modul | Integrasi |
|-------|-----------|
| Media Library | Cover campaign (`cover_id`), gambar OG SEO (`og_image_id`), sertifikat PDF |
| Settings/Payment | Rekening & QRIS kategori `donasi` → fallback `general` |
| Anggota | `member_id` optional untuk donatur anggota |
| Keuangan | Konfirmasi → `recordIncome()`: Debit Kas / Kredit Dana Titipan (2200) |
| Pengurus | `created_by` campaign → FK ke officers |
| Notifikasi (WA add-on) | Kirim notif ke admin saat donasi masuk (roadmap) |
| SEO Module | `SeoPanel` di CampaignForm — kolom SEO di `campaigns` |
| **Billing** | Cart-based donation → `invoice_items.itemType='donation'`, `itemId=campaign.id` |

---

## 13a. Dua Jalur Donasi — Tracking Lengkap

Sistem memiliki DUA jalur donasi yang harus ditampilkan secara terintegrasi:

### Jalur A — Donasi Langsung (Sistem Lama)
Admin input manual via `/donasi/transaksi/new`.

```
donations (donationNumber, donorName, campaignId, ...)
   ↓ FK: source_type='donation', source_id=donation.id
payments (amount, status, method, confirmedBy, ...)
```

Saat konfirmasi via `confirmDonationAction`:
- `payment.status → paid`
- `campaign.collected_amount += amount` (atomic SQL)

### Jalur B — Donasi via Keranjang (Sistem Billing)
Donatur checkout via front-end publik `/{slug}/campaign/{slug}`.

```
invoice_items (itemType='donation', itemId=campaign.id, total=nominal)
   ↓ FK: invoiceId
invoices (status, customerName, total, ...)
   ↓ M2M via invoice_payments
payments (amount, status, ...)
```

Saat konfirmasi via `confirmInvoicePaymentAction` atau `verifySubmittedPaymentAction`:
- `payment.status → paid`
- `invoice.status → paid`
- **`campaign.collected_amount += sum(donation items)`** — sync dilakukan di `billing/actions.ts`

### `collected_amount` adalah source of truth ringkasan

Kolom `campaigns.collected_amount` di-update oleh KEDUANYA:
- Jalur A: `confirmDonationAction` via `sql\`collected_amount + ${amount}\``
- Jalur B: billing actions setelah invoice paid

**Untuk display real-time yang akurat** (misal di campaign detail page), hitung LANGSUNG dari kedua jalur:
```typescript
// Jalur A: SUM payments yang paid
const oldCollected = donations.filter(d => d.paymentStatus === "paid")
  .reduce((sum, d) => sum + parseFloat(d.paymentAmount), 0);

// Jalur B: SUM invoice_items yang invoicenya paid
const cartCollected = cartDonations.filter(d => d.invoiceStatus === "paid")
  .reduce((sum, d) => sum + parseFloat(d.itemTotal), 0);

const totalCollected = oldCollected + cartCollected;
```

### Ringkasan Keuangan di Campaign Detail Page

4-box summary di `/donasi/campaign/[id]`:

| Kotak | Sumber Data | Formula |
|-------|------------|---------|
| **Terkumpul** | Payments (jalur A) + Invoice items (jalur B) | `oldCollected + cartCollected` |
| **Target** | `campaigns.target_amount` | — |
| **Disalurkan** | `disbursements WHERE purposeType='donation_payout' AND purposeId=campaignId AND status='paid'` | SUM |
| **Sisa Titipan** | Terkumpul - Disalurkan | `totalCollected - totalDisbursed` |

### Penyaluran (Disbursement)

Penyaluran dicatat via Keuangan → Pengeluaran (type: `donation_payout`):
```sql
disbursements.purposeType = 'donation_payout'
disbursements.purposeId   = campaign.id
disbursements.status      = 'paid'  -- saat benar-benar disalurkan
```

Ditampilkan di campaign detail page sebagai "Riwayat Penyaluran".

### Admin Transaksi List

`/donasi/transaksi` menampilkan DUA tabel:
1. **Donasi Langsung** — dari `donations` + `payments` (jalur A)
2. **Donasi via Keranjang** — dari `invoice_items` + `invoices` (jalur B), komponen `CartDonationsTable`

### Customer View (`/akun/transaksi`)

Invoice dengan `invoice_items.itemType='donation'` muncul di riwayat transaksi anggota.
Icon: Heart (pink) untuk donasi, berbeda dari Package (produk) dan Ticket (tiket).

---

## 14. Pengaturan Donasi + Nominal Default per Campaign

### 14a. Konsep

Dua layer nominal donasi yang saling berinteraksi:

```
Layer 1 — Tenant level (berlaku untuk semua campaign)
  Rekomendasi nominal: [10.000, 50.000, 100.000, 500.000]
  Max 4 rekomendasi, admin bisa kustom
  Disimpan di settings (key=donation_config, group=donasi)

Layer 2 — Campaign level (berlaku hanya untuk campaign tertentu)
  default_amount: NUMERIC(15,2) nullable
  null  = gunakan rekomendasi + kolom custom (perilaku default)
  diisi = nominal dikunci, tidak ada pilihan lain
```

**Perilaku front-end:**

```
Campaign.default_amount != null?
  ✅ YA  → Tampilkan nominal terkunci saja
            "Nominal donasi: Rp 100.000 (tetap)"
            Tidak ada rekomendasi chip, tidak ada custom input
            User hanya bisa klik Donasi Sekarang

  ❌ TIDAK → Tampilkan rekomendasi (dari settings tenant) + custom input
              [Rp 10K] [Rp 50K] [Rp 100K] [Rp 500K]
              [         Nominal lain: Rp ________      ]
              User bisa pilih chip ATAU ketik nominal sendiri
```

---

### 14b. Perubahan Schema

**Kolom baru di `campaigns`:**
```sql
ALTER TABLE "{s}".campaigns
  ADD COLUMN IF NOT EXISTS default_amount NUMERIC(15,2);
  -- null = tidak ada default (pakai rekomendasi)
  -- diisi = nominal dikunci di front-end
```

**Drizzle schema — tambah ke `createCampaignsTable()`:**
```typescript
defaultAmount: numeric("default_amount", { precision: 15, scale: 2 }),
```

**Settings baru — group `donasi`:**
```json
key   = "donation_config"
group = "donasi"
value = {
  "recommended_amounts": [10000, 50000, 100000, 500000]
}
```

**CHECK constraint `settings.group`** perlu diperluas:
```sql
-- Tambahkan 'donasi' ke CHECK constraint di create-tenant-schema.ts dan DDL migration
CHECK ("group" IN ('general','contact','payment','display','mail','notif','website','keuangan','toko','donasi'))
```

---

### 14c. Route Pengaturan

```
app/(dashboard)/[tenant]/donasi/
└── pengaturan/
    └── page.tsx    → DonationSettingsClient (rekomendasi nominal)
```

Sub-nav `DonasiNav` diperluas dengan item "Pengaturan" (icon: Settings2).

---

### 14d. UI Pengaturan (`/donasi/pengaturan`)

```
┌─────────────────────────────────────────────────────┐
│  Pengaturan Donasi                                  │
├─────────────────────────────────────────────────────┤
│  Rekomendasi Nominal                                │
│  Tampil sebagai pilihan cepat di form donasi publik │
│  Maksimal 4 rekomendasi                             │
│                                                     │
│  [Rp 10.000  ✕]  [Rp 50.000  ✕]                    │
│  [Rp 100.000 ✕]  [Rp 500.000 ✕]                    │
│                                                     │
│  [+ Tambah Rekomendasi]  (disabled jika sudah 4)    │
│                                                     │
│  Catatan: Rekomendasi tidak tampil jika campaign    │
│  memiliki nominal tetap (default amount).           │
│                                                     │
│  [Simpan Pengaturan]                                │
└─────────────────────────────────────────────────────┘
```

**Input tambah rekomendasi:**
- Input angka (Rp format)
- Tekan Enter atau klik + → tambah ke list
- Klik ✕ → hapus
- Sort: diurutkan ascending otomatis sebelum disimpan

---

### 14e. Perubahan CampaignForm (Admin)

Tambah field **Nominal Tetap (Opsional)** di sidebar campaign form:

```
┌─────────────────────────────────────┐
│  Nominal Tetap (Opsional)           │
│  [Rp ___________________]           │
│  Jika diisi, donatur tidak bisa     │
│  memilih nominal lain. Rekomendasi  │
│  dan input custom disembunyikan.    │
└─────────────────────────────────────┘
```

- Input: `type="number"`, nullable (kosong = null)
- Posisi di sidebar: setelah field Target Nominal

---

### 14f. UI Front-end — Form Donasi Publik

**Saat `default_amount = null` (bebas pilih):**
```
Pilih Nominal:
  [Rp 10.000] [Rp 50.000] [Rp 100.000] [Rp 500.000]  ← dari settings

  Nominal lain:
  [Rp _______________]  ← custom input, always tampil

  → Chip yang diklik = selected (highlight), custom input dikosongkan
  → Ketik di custom input = chip-chip di-deselect
```

**Saat `default_amount != null` (nominal terkunci):**
```
Nominal Donasi:
  Rp 100.000  (tetap)   ← tidak bisa diubah

  [Donasi Sekarang]
```

---

### 14g. Data yang Dibutuhkan Front-end

Server component halaman publik fetch:
```typescript
// 1. Data campaign (termasuk default_amount)
const campaign = await tenantDb.select({ ..., defaultAmount: schema.campaigns.defaultAmount })...

// 2. Settings rekomendasi (hanya jika default_amount = null)
let recommendedAmounts: number[] = [];
if (!campaign.defaultAmount) {
  const settings = await getSettings(tenantClient, "donasi");
  const config = settings.donation_config as { recommended_amounts?: number[] } | undefined;
  recommendedAmounts = config?.recommended_amounts ?? [10000, 50000, 100000, 500000];
}
```

Pass ke client component:
```typescript
<DonationForm
  campaign={campaign}
  defaultAmount={campaign.defaultAmount ? Number(campaign.defaultAmount) : null}
  recommendedAmounts={recommendedAmounts}
  // ...
/>
```

---

### 14h. Server Actions

```typescript
// Di donasi/actions.ts — baru
saveDonationSettingsAction(slug, { recommendedAmounts: number[] })
  → validasi max 4 item, semua > 0
  → upsertSetting(tenantDb, "donation_config", "donasi", { recommended_amounts: sorted })

// Di donasi/actions.ts — update updateCampaignAction
// Terima field defaultAmount?: number | null
// Set ke null jika input kosong
```

---

### 14i. Urutan Implementasi

```
Step D1: Schema
  - Tambah default_amount ke Drizzle schema campaigns
  - Tambah 'donasi' ke settings CHECK constraint (create-tenant-schema.ts)
  - DDL migration untuk tenant existing (migration-tenant-pc-ikpm-jogjakarta.sql)

Step D2: Pengaturan admin (/donasi/pengaturan)
  - DonasiNav: tambah item Pengaturan
  - saveDonationSettingsAction
  - DonationSettingsClient (UI chip + input)
  - Page server component

Step D3: CampaignForm — field default_amount
  - Input di sidebar
  - Update updateCampaignAction + createCampaignAction terima defaultAmount

Step D4: Front-end halaman publik
  - Fetch recommendedAmounts dari settings
  - DonationForm: conditional UI (rekomendasi vs nominal terkunci)
```

---

### 14j. Desain Kartu Arsip (Default Grid/List/Ringkas) — DIGANTIKAN, lihat § 14l

> **Status: DIHAPUS 2026-07-17, di hari yang sama dengan implementasi.** Setelah dicoba, user minta
> setting ini dihapus — layout kartu arsip sekarang **selalu Grid** (desktop) dan **selalu List**
> (mobile) secara otomatis via breakpoint CSS, bukan pilihan admin. Section terbaru: **§ 14l**.
> Bagian di bawah ini dipertahankan sebagai catatan sejarah (kenapa awalnya dibangun sebagai
> setting) — jangan diikuti untuk implementasi baru, ikuti § 14l.

Rencana awal ditulis sesuai permintaan user ("buat perencanaan dulu di arsitektur donasi... biar
mudah evaluasi dan penambahannya") sebelum eksekusi kode dimulai.

**Latar belakang**

`CampaignCard` (`components/website/public/campaign-cards/campaign-card.tsx`) sudah punya 3 variant
layout yang lengkap dan siap render — `grid` | `list` | `ringkas` — didefinisikan di
`lib/campaign-card-templates.ts` (`CAMPAIGN_CARD_VARIANTS`, `CAMPAIGN_CARD_VARIANT_LABELS`,
`CAMPAIGN_CARD_VARIANT_DESCRIPTIONS`). Variant ini SELAMA INI hanya bisa dipilih **per-instance** di
landing page section builder (`CampaignsSection` — admin pilih variant saat susun section landing).

Dua tempat lain memanggil `<CampaignCard>` dengan **hardcode** `variant="grid"`, tanpa cara
mengubahnya sama sekali:
- `app/(public)/[tenant]/campaign/page.tsx` (arsip publik `/campaign`) — baris ~172
- `app/(public)/[tenant]/campaign/[slug]/page.tsx` (bagian "Campaign Lainnya" / related campaigns
  di halaman detail) — baris ~330

**Keputusan yang dikunci** (dikonfirmasi user via klarifikasi 2026-07-17, dipilih dari 2 opsi yang
dipresentasikan):

> Setting baru **hanya memilih salah satu dari 3 layout yang SUDAH ADA** (Grid/List/Ringkas) sebagai
> default untuk kedua tempat hardcode di atas. **Bukan** membangun sumbu "desain visual baru"
> (beda dengan pola Header/Footer/Hero/Strip Modul di `docs/arsitektur-frontend-publik.md` /
> `docs/arsitektur-strip-modul.md` yang tumbuh multi-desain dengan komponen render terpisah per
> desain). Infrastruktur render (`CampaignCard` dispatcher + 3 komponen `CampaignCardGrid/List/
> Ringkas`) sudah lengkap sejak § 11b — **tidak perlu kode render baru**, murni menghubungkan
> setting yang belum ada ke pemanggilan yang sudah hardcode.

Tidak ada precedent serupa di modul lain (dicek eksplisit: `/toko/pengaturan` tidak punya setting
desain kartu produk — `/produk` archive juga hardcode `variant="grid"`, tapi itu di luar scope
permintaan ini, dicatat sebagai potensi kerja serupa di masa depan kalau diminta).

**Data — settings baru, group `donasi`** (group ini sudah ada di CHECK constraint sejak § 14a/14b,
tidak perlu migration DDL baru):
```json
key   = "campaign_card_design"
group = "donasi"
value = { "variant": "grid" }
```
Default `"grid"` kalau key belum pernah disimpan — perilaku sekarang (hardcode grid) tidak berubah
untuk tenant yang belum pernah membuka halaman pengaturan ini. Fitur ini non-breaking / opt-in.

**UI — section baru di `/donasi/pengaturan`**

Ditambahkan sebagai section ketiga (setelah Nominal Rekomendasi dan Qurban), pola sama Design Layout
picker yang sudah dipakai di Hero/Posts/Strip Modul (radio card, bukan `<select>` — konsisten
standar Combobox/pilihan visual project ini):

```
┌───────────────────────────────────────────────────────────┐
│  Desain Kartu Arsip                                         │
│  Tampilan kartu campaign di halaman /campaign (arsip)        │
│  dan bagian "Campaign Lainnya" di halaman detail.            │
│  Tidak memengaruhi section Campaign yang sudah disusun        │
│  manual di landing page — itu tetap independen.               │
│                                                               │
│  ( ) Grid      Cover + judul + progress bar + badge tipe.     │
│                Cocok untuk grid 3 kolom.                      │
│  ( ) List      Horizontal, thumbnail kecil + progress mini.   │
│  ( ) Ringkas   Cover + judul + progress tipis, padat.          │
│                                                               │
│  [Simpan]                                                     │
└───────────────────────────────────────────────────────────┘
```
Label dan deskripsi tiap opsi **reuse langsung** dari `CAMPAIGN_CARD_VARIANT_LABELS` dan
`CAMPAIGN_CARD_VARIANT_DESCRIPTIONS` (`lib/campaign-card-templates.ts`) — tidak ditulis ulang.

**Server action** — `donasi/actions.ts`, pola identik `saveDonationSettingsAction`:
```typescript
saveCampaignCardDesignAction(slug, variant: CampaignCardVariant)
  → validasi variant termasuk CAMPAIGN_CARD_VARIANTS
  → upsertSetting(tenantDb, "campaign_card_design", "donasi", { variant })
```

**Perubahan pemanggil (2 titik, baca setting sebelum render)**:
- `campaign/page.tsx` — fetch `getSettings(tenantClient, "donasi")`, ambil
  `settings.campaign_card_design?.variant ?? "grid"`, pass ke `<CampaignCard variant={...}>`
  menggantikan hardcode `"grid"`.
- `campaign/[slug]/page.tsx` — sama, untuk section "Campaign Lainnya" (related campaigns).

**Di luar scope (dicatat eksplisit, bukan lupa)**:
- Section builder landing page (`CampaignsSection`) **tetap independen** — admin masih pilih variant
  sendiri per section instance saat susun landing page, TIDAK otomatis mengikuti default baru ini.
  Setting ini murni untuk halaman arsip/detail publik yang sebelumnya tidak configurable sama sekali.
- Setting Grid/List/Ringkas ini **hanya berlaku untuk campaign non-qurban** — lihat § 14k, card
  qurban dispatch otomatis berdasarkan tipe, di luar 3 pilihan layout ini.
- Toko (`/produk` archive, `ProductCard`) punya gap serupa (hardcode `variant="grid"`, tidak ada
  setting) — di luar scope sesi ini, dicatat sebagai kandidat kerja serupa di masa depan.

**Urutan implementasi**:
```
Step CD1: saveCampaignCardDesignAction (donasi/actions.ts) + baca setting di 2 halaman publik
          (campaign/page.tsx, campaign/[slug]/page.tsx) — ganti hardcode "grid"
Step CD2: UI picker di /donasi/pengaturan (3 opsi radio card, reuse label/deskripsi existing)
Step CD3: Uji manual: ganti setting → /campaign dan /campaign/{slug} ikut berubah;
          section builder landing page TIDAK terpengaruh (tetap independen, verifikasi eksplisit)
```

**File yang dibuat/diubah:**
- `lib/campaign-card-templates.ts` — tambah `CAMPAIGN_CARD_VARIANT_*` reuse (tidak berubah),
  `infoBlock` field (lihat § 14k)
- `components/donasi/campaign-card-design-settings-client.tsx` (baru) — picker 3 opsi
- `donasi/actions.ts` — `saveCampaignCardDesignAction`
- `donasi/pengaturan/page.tsx` — section ketiga "Desain Kartu Arsip"
- `campaign/page.tsx` — baca setting, ganti hardcode `variant="grid"`; wrapper grid berubah jadi
  `flex flex-col` khusus untuk variant `list` (perlu, karena `CampaignCardList` didesain untuk
  layout vertikal `border-t` antar item, bukan grid cell)
- `campaign/[slug]/page.tsx` — sama untuk section "Campaign Lainnya"

---

### 14k. Info Block Polimorfik (Bukan Card Terpisah) — Revisi

> **Status: SELESAI — diimplementasikan 2026-07-17.** Merevisi draf pertama (dispatch card terpisah
> per tipe) setelah didiskusikan ulang dengan user 2026-07-17. **§14k versi awal (card qurban
> terpisah) DIBATALKAN** — diganti pendekatan di bawah ini.

**Kenapa direvisi**: draf pertama membuat `CampaignCardQurban` sebagai komponen berdiri sendiri,
lepas dari Grid/List/Ringkas. User menunjukkan qurban akan terus berkembang — bukan cuma "beli 1
ekor", tapi juga **patungan** (sudah ada fondasi schema-nya: `qurban_sapi_groups`) dan **tabungan**
qurban (belum ada schema-nya sama sekali, rencana masa depan) — kemungkinan akan terus bertambah
sub-tipe lain. Kalau tiap sub-tipe dapat komponen card sendiri, dikalikan 3 layout (Grid/List/
Ringkas) kalau nanti perlu ikut opsi § 14j juga, jumlah file berlipat cepat dan makin sulit dirawat.

**Pendekatan yang benar**: badan card (cover, badge, judul, posisi CTA) **tetap satu** untuk semua
tipe campaign — yang berbeda cuma **satu slot kecil di tengah** ("info block") yang sebelumnya
selalu progress bar. Slot ini jadi polimorfik: switch berdasarkan `kind`, bukan berdasarkan
komponen card yang berbeda. Analogi WordPress: bukan `content-{type}.php` (template penuh
terpisah), tapi `get_template_part('parts/info-block', $kind)` — *partial* kecil yang di-*include*
beda-beda di dalam `content.php` yang sama.

```
CampaignCardGrid / CampaignCardList / CampaignCardRingkas (tidak berubah strukturnya):
  [ Cover ] [ Badge ] [ Judul ] → <InfoBlock data={campaign.infoBlock} /> ← SATU-SATUNYA yang beda
  → [ CTA ]
```

`variant` (§ 14j, Grid/List/Ringkas) dan `infoBlock.kind` (tipe informasi) jadi **dua sumbu
independen** — kombinasi bebas. Campaign qurban tetap bisa tampil sebagai Grid, List, atau Ringkas
sesuai setting § 14j; yang berubah cuma bagian tengahnya.

**`CampaignCardInfoBlock` — discriminated union, terbuka untuk sub-tipe baru**:
```typescript
// lib/campaign-card-templates.ts — pengganti progressPercent/collectedAmount polos
type CampaignCardInfoBlock =
  | { kind: "progress"; collected: number; target: number | null; percent: number | null }
    // donasi/infaq/zakat/wakaf — progress bar seperti sekarang (perilaku tidak berubah)
  | { kind: "qurban_tersedia"; minPrice: number; availableTypes: QurbanAnimalType[]; remainingSlots: number }
    // qurban umum (beli individu/patungan sapi campur) — dari qurban_animals, dibangun sekarang
  | { kind: "qurban_habis" };
    // semua hewan qurban campaign ini habis/nonaktif — dibangun sekarang, fallback dari kind di atas

// SUDAH DIANTISIPASI, BELUM DIBANGUN (schema belum ada, tunggu fitur sungguhan):
//  | { kind: "qurban_patungan"; pricePerSlot: number; filledSlots: number; totalSlots: number }
//  | { kind: "qurban_tabungan"; targetAmount: number; savedAmount: number; percent: number }
```

Menambah sub-tipe baru nanti (patungan sebagai tampilan terpisah dari "tersedia umum", tabungan,
dst) = tambah satu varian union + satu `case` di fungsi render info block — **tidak** menyentuh
`CampaignCardGrid`/`List`/`Ringkas` sama sekali, dan tidak menambah file card baru.

**Isi tampilan tiap `kind`** (di dalam badan card yang sama, apapun layout § 14j yang aktif):
```
kind="progress" (existing, tidak berubah):
  ▓▓▓▓▓▓▓▓░░░░  62% · Terkumpul Rp 12.400.000 dari Rp 20.000.000

kind="qurban_tersedia" (baru, dibangun sekarang):
  Mulai dari Rp 2.500.000
  🐐 Kambing   🐄 Sapi        (chip jenis hewan yang stock > booked)
  Sisa 12 slot

kind="qurban_habis" (baru, dibangun sekarang):
  Hewan qurban untuk campaign ini sudah habis
```
CTA tetap ikut `campaignType` seperti sekarang (bukan bagian dari info block) — "Pilih Hewan →"
untuk qurban, "Donasi Sekarang →" untuk lainnya. Ini styling kecil di level card, bukan union baru.

**Fungsi render info block** — satu tempat, dipakai oleh ketiga layout:
```typescript
// components/website/public/campaign-cards/campaign-card-info-block.tsx (baru)
export function CampaignCardInfoBlock({ info }: { info: CampaignCardInfoBlock }) {
  switch (info.kind) {
    case "progress":         return <ProgressBarBlock ... />;   // ekstraksi dari kode existing
    case "qurban_tersedia":  return <QurbanAvailableBlock ... />;
    case "qurban_habis":     return <QurbanSoldOutBlock ... />;
  }
}
```
`CampaignCardGrid`/`List`/`Ringkas` masing-masing ganti blok `{campaign.campaignType !== "qurban"
&& (...)}` yang sekarang ada (hardcode progress bar, hide untuk qurban) dengan
`<CampaignCardInfoBlock info={campaign.infoBlock} />` — refactor kecil, bukan penambahan
percabangan baru per layout.

**Data yang perlu ditarik ke fetch layer** (mengganti `progressPercent`/`collectedAmount` polos di
`CampaignCardData` dengan field `infoBlock` — perlu resolve di titik yang sama tempat
`CampaignCardData[]` dirakit, lihat 3 titik di bawah):
```typescript
// Untuk campaign non-qurban: infoBlock = { kind: "progress", collected, target, percent }
// (data yang sama yang sudah difetch sekarang, cuma dibungkus jadi union)

// Untuk campaign qurban — query tambahan HANYA saat campaignType === "qurban":
SELECT animal_type, price, stock, booked
FROM qurban_animals
WHERE campaign_id = :id AND is_active = true AND stock > booked
ORDER BY price ASC
// Hasil kosong → infoBlock = { kind: "qurban_habis" }
// Hasil ada    → infoBlock = { kind: "qurban_tersedia", minPrice: baris[0].price,
//                               availableTypes: distinct(animal_type),
//                               remainingSlots: sum(stock - booked) }
```

**Titik fetch yang perlu diperluas** (3 titik yang sudah merakit `CampaignCardData[]`):
- `campaign/page.tsx` (arsip)
- `campaign/[slug]/page.tsx` (related campaigns)
- Fetch layer `CampaignsSection` (landing page section builder)

**Di luar scope § 14k (untuk sekarang)**:
- `qurban_patungan` dan `qurban_tabungan` sebagai `kind` terpisah — union sudah didesain terbuka
  untuk ini, tapi TIDAK dibangun sekarang (tabungan belum ada schema-nya sama sekali; patungan
  masih bisa direpresentasikan cukup baik oleh `qurban_tersedia` untuk saat ini). Dibangun nanti
  kalau fitur sungguhan sudah dirancang — cukup tambah 1 varian union + 1 `case`, tidak perlu
  redesain ulang seperti draf pertama.
- Tidak mengubah alur beli/pilih hewan di halaman detail campaign — § 14k murni soal tampilan CARD
  di arsip/related/section, bukan form pembelian.

**Urutan implementasi**:
```
Step CQ1: CampaignCardInfoBlock type (union) + komponen render (ProgressBarBlock ekstraksi dari
          kode existing + QurbanAvailableBlock + QurbanSoldOutBlock baru)
Step CQ2: Perluas 3 titik fetch (archive, related, section builder) — resolve infoBlock per
          campaign (progress utk umum, query qurban_animals utk qurban)
Step CQ3: CampaignCardGrid/List/Ringkas — ganti blok progress-bar-hardcode dengan
          <CampaignCardInfoBlock info={campaign.infoBlock} />; sesuaikan teks CTA per campaignType
Step CQ4: Uji manual: campaign umum tetap tampil progress bar seperti sebelumnya (regresi check);
          campaign qurban tampil harga+chip+slot di ketiga layout (Grid/List/Ringkas — verifikasi
          kombinasi bebas dengan setting § 14j)
```

**File yang dibuat/diubah:**
- `lib/campaign-card-templates.ts` — `CampaignCardInfoBlock` union, `QurbanAnimalType`,
  `buildProgressInfoBlock()`, `buildQurbanInfoBlock()` (pure, tanpa query DB); `CampaignCardData`
  dapat field `infoBlock` baru. `progressPercent`/`collectedAmount`/`targetAmount` **dipertahankan**
  (tidak dihapus) — dipakai featured-hero block `campaigns-design-2.tsx` yang di luar scope § 14k
  (di luar 3 titik fetch card biasa, render manual sendiri, tidak disentuh sesi ini)
- `lib/campaign-info-block.ts` (baru) — `resolveQurbanInfoBlocks()`, batch query (satu `inArray`
  query untuk semua campaign qurban di satu halaman, bukan N+1)
- `components/website/public/campaign-cards/campaign-card-info-block.tsx` (baru) — render polimorfik
  berdasarkan `info.kind`, parameter `layout` untuk menyesuaikan bentuk per Grid/List/Ringkas
- `campaign-card-grid.tsx` / `-list.tsx` / `-ringkas.tsx` — blok `{campaignType !== "qurban" && (...)}`
  diganti `<CampaignCardInfoBlock info={campaign.infoBlock} layout="..." />`
- 3 titik fetch (`campaign/page.tsx`, `campaign/[slug]/page.tsx`, `campaigns-section.tsx`) — tambah
  batch resolve `qurbanInfoMap` untuk campaign qurban di hasil query, `infoBlock` dihitung per row

---

### 14l. Layout Kartu Responsif — REVISI, salah paham scope, lihat § 14m

> **Status: SUPERSEDED 2026-07-17, di hari yang sama.** Versi ini menghapus TOTAL setting admin
> (§ 14j) dan menggantinya dengan layout hardcode tunggal. **Ini salah paham** — user
> mengoreksi: setting-nya bukan mau dihapus, tapi mau **direstrukturisasi** jadi registry desain
> bernomor (pola sama Hero/Strip Modul: "Desain 1", nanti nambah "Desain 2" dst), dan ATURAN
> grid-desktop/list-mobile berlaku sebagai **baseline wajib untuk setiap desain di registry itu**
> — bukan alasan untuk meniadakan pilihan admin sama sekali. Lihat § 14m untuk versi final.
> Isi asli di bawah ini dipertahankan sebagai catatan sejarah — jangan diikuti untuk implementasi.

**Keputusan (versi ini, sudah tidak berlaku)**: layout kartu campaign otomatis mengikuti ukuran
layar, tidak ada setting sama sekali di `/donasi/pengaturan` untuk ini.

| Konteks | Desktop (≥768px, `md:`) | Mobile (<768px) |
|---|---|---|
| Arsip `/campaign` | Grid 3 kolom | List (vertikal, satu kolom) |
| "Campaign Lainnya" (`/campaign/{slug}`) | Grid 3 kolom | List |
| Section Campaign di landing page (Desain 1 "Grid Donasi") | Grid 3 kolom | Slider horizontal (scroll-snap, bukan list) |

**Yang tetap benar dan dibawa ke § 14m tanpa perubahan**: tabel di atas (grid desktop/list mobile
untuk arsip+related, slider khusus landing page Desain 1), pola dual-render CSS breakpoint
(`hidden md:grid` + `md:hidden`, bukan JS/device-detection), dan implementasi slider landing page
di `campaigns-design-1.tsx` — semua itu TIDAK diubah oleh § 14m, cuma dibungkus ulang jadi
"Desain 1" di dalam registry, bukan dihapus.

**Yang salah dan dikoreksi § 14m**: penghapusan total section "Desain Kartu Arsip" +
`saveCampaignCardDesignAction` + client component picker. Seharusnya direstrukturisasi (rename
konsep dari "pilih Grid/List/Ringkas" jadi "pilih Desain 1/2/3..."), bukan dihapus.

---

### 14m. Registry Desain Kartu Arsip (Bernomor, Bukan Grid/List/Ringkas) — Final

> **Status: SELESAI — diimplementasikan 2026-07-17.** Versi final setelah 2 putaran koreksi
> (§ 14j → § 14l → § 14m). Pola sama `HERO_SECTION_DESIGNS`/`MODULE_SECTION_DESIGNS`: registry
> desain bernomor, cuma 1 desain sekarang, terbuka untuk desain baru nanti.

**Konsep yang dikunci**: setting di `/donasi/pengaturan` **tetap ada** — bukan Grid/List/Ringkas
lagi (itu detail implementasi internal, bukan pilihan admin), tapi **"Desain 1", "Desain 2", dst**
— identik pola dengan Header/Footer/Hero/Strip Modul yang sudah dibangun sesi-sesi sebelumnya.
Sekarang baru ada **1 desain** ("Desain 1 — Klasik"), yang isinya persis apa yang sudah dibangun
di § 14l (Grid desktop / List mobile).

**Aturan wajib untuk SEMUA desain di registry ini, sekarang dan nanti** (ditegaskan eksplisit oleh
user): *"setiap design grid dalam kontek donasi sifatnya: grid ketika di desktop, dan list ketika
di mobile."* Ini bukan properti Desain 1 saja — ini **konstrain baseline** yang harus diikuti
desain manapun yang ditambah ke registry ini nanti (Desain 2, 3, dst boleh beda dari sisi visual
kartunya — warna, badge, susunan info — tapi WAJIB tetap grid di desktop dan list di mobile,
tidak boleh grid-sempit di kedua breakpoint).

**Registry** (`lib/campaign-archive-card-designs.ts`, baru):
```typescript
export const CAMPAIGN_ARCHIVE_CARD_DESIGN_IDS = ["1"] as const;
export type CampaignArchiveCardDesignId = typeof CAMPAIGN_ARCHIVE_CARD_DESIGN_IDS[number];

export const CAMPAIGN_ARCHIVE_CARD_DESIGNS: Record<CampaignArchiveCardDesignId, { label: string; description: string }> = {
  "1": { label: "Klasik", description: "Grid 3 kolom di desktop, List satu kolom di mobile." },
};
```

**Dispatcher** (pola sama `hero-section.tsx`/`modules-section.tsx`):
```
components/website/public/campaign-cards/
├── campaign-archive-cards.tsx           → dispatcher, switch(design) { default: Design1 }
└── campaign-archive-cards-design-1.tsx  → isi asli § 14l (grid desktop / list mobile)
```
Nambah desain baru nanti = tambah 1 ID + 1 komponen `campaign-archive-cards-design-N.tsx` yang
WAJIB tetap ikuti aturan grid-desktop/list-mobile di atas + 1 `case` di dispatcher — tidak perlu
ubah `campaign/page.tsx` atau `campaign/[slug]/page.tsx` sama sekali.

**Setting** — group `donasi`, key baru (ganti nama dari `campaign_card_design` di § 14j yang sudah
tidak dipakai, supaya jelas bedanya secara semantik — value lama berbentuk `{variant}`, ini
`{design}`):
```json
key   = "campaign_archive_design"
group = "donasi"
value = { "design": "1" }
```

**Server action** — `donasi/actions.ts`: `saveCampaignArchiveDesignAction(slug, design)`, validasi
`CAMPAIGN_ARCHIVE_CARD_DESIGN_IDS.includes(design)`, `upsertSetting(..., "campaign_archive_design", "donasi", { design })`.

**UI picker** — `components/donasi/campaign-archive-design-settings-client.tsx` (baru, gantikan
file § 14j yang sudah dihapus): radio-card list dari `CAMPAIGN_ARCHIVE_CARD_DESIGN_IDS`, label
"Desain {id} — {meta.label}". Karena baru 1 opsi, tampil catatan italic "Belum ada desain
alternatif — akan ditambah di sini nanti" — supaya admin paham ini BUKAN bug/UI kosong, tapi
memang baru 1 desain, sama seperti pesan yang sudah dipakai di picker Header/Footer saat baru 1-2
opsi tersedia.

**File yang dipakai bersama di dua halaman publik** (archive + related campaigns) — SATU
dispatcher, bukan diduplikasi:
```tsx
// campaign/page.tsx & campaign/[slug]/page.tsx — pola sama persis
const donasiSettings   = await getSettings(tenantClient, "donasi");
const archiveDesignRaw = donasiSettings.campaign_archive_design as { design?: string } | undefined;
const archiveDesign     = CAMPAIGN_ARCHIVE_CARD_DESIGN_IDS.includes(archiveDesignRaw?.design as CampaignArchiveCardDesignId)
  ? (archiveDesignRaw!.design as CampaignArchiveCardDesignId) : "1";
// ...
<CampaignArchiveCards design={archiveDesign} campaigns={campaigns} tenantSlug={slug} />
```

**Yang TIDAK berubah dari § 14l**: slider mobile khusus landing page (`campaigns-design-1.tsx`,
Desain 1 landing SECTION — beda registry dari registry ini, lihat catatan di bawah) tetap sama
persis. § 14k (info block polimorfik qurban) tidak tersentuh sama sekali.

**Dua registry desain campaign yang TIDAK BOLEH TERTUKAR** (nama mirip, konteks beda):
| Registry | File | Untuk | Desain saat ini |
|---|---|---|---|
| `CampaignArchiveCardDesignId` | `lib/campaign-archive-card-designs.ts` | Kartu di `/campaign` (arsip) + "Campaign Lainnya" | 1 ("Klasik") |
| `CampaignsSectionDesignId` | `lib/campaigns-section-designs.ts` | Section Campaign di landing page (sudah ada sejak § 11b) | 3 ("Grid Donasi"/"Campaign Unggulan"/"Daftar Donasi") |

Keduanya independen — mengubah setting arsip TIDAK memengaruhi section landing page, dan
sebaliknya. Kalau nanti nambah desain baru, pastikan nambah ke registry yang benar sesuai
konteksnya (arsip vs landing section).

**File yang dihapus dari § 14l** (revert sebagian): tidak ada — § 14l sudah dihapus totalnya di
langkah ini, digantikan file-file baru di atas (nama berbeda: `campaign-archive-*` bukan
`campaign-card-design-*`, `campaign_archive_design` bukan `campaign_card_design`).

---

### 14n. Desain 2 — Modern Capsule (Card + Section Landing) — REVISI, lihat § 14o

> **Status: SUPERSEDED 2026-07-17, di hari yang sama.** Bagian "dua manifestasi, satu komponen
> kartu" di bawah — Desain 4 TERPISAH di registry landing section — adalah **salah paham**.
> Dikoreksi user: *"design card yang kita buat untuk arsip itu adalah card design untuk section
> donasi, sehingga konsisten antara card di section landingpage dan card ketika menjadi
> arsip... kecuali nanti kita bikin design section donasi yang mengharuskan atau membutuhkan
> card custom."* Maksud sebenarnya: Desain Kartu Arsip (Klasik/Modern Capsule) adalah **satu
> sumber kebenaran** untuk tampilan card campaign — section landing "Grid Donasi" (layout paling
> generik, bukan featured/list) WAJIB otomatis ikut setting itu, BUKAN punya pilihan "Desain 4"
> terpisah sendiri. Lihat § 14o untuk versi final. Isi di bawah dipertahankan sebagai catatan
> sejarah — jangan diikuti untuk implementasi baru.

Sumber desain: `design-refs/Bantuanku/Bantuanku Landing.html`, section "Aksi Prioritas"
(baris ~384–502) — card `<article class="... rounded-3xl overflow-hidden shadow-soft lift">`.
Bagian ini (komponen `CampaignCardCapsule`, keputusan "ambil visual bukan mesin", info block
reuse § 14k, CTA via `<span class="btn ...">`) **semuanya tetap benar dan dibawa ke § 14o tanpa
perubahan** — yang direvisi HANYA cara Desain 2 dipasang ke landing section (bukan komponen
kartunya sendiri).

**Keputusan yang dikunci — ambil visual, bukan "mesin"**: card sumber punya badge urgensi
("MENDESAK" merah berkedip / "PRIORITAS" kuning) di pojok kiri-atas gambar. Dikonfirmasi user:
sistem kita tidak punya konsep urgensi/prioritas campaign — **badge ini TIDAK diambil sama
sekali**. Info yang ditampilkan murni yang sudah kita punya: progress terkumpul/target, hari
tersisa, jumlah donatur. Badge kategori (kanan-atas gambar) tetap diambil — reuse
`CAMPAIGN_TYPE_LABELS`/`CAMPAIGN_TYPE_COLORS` + `categoryName` yang sudah ada.

**Dua manifestasi, satu komponen kartu** — persis pola Desain 1 (Klasik):

| Konteks | Registry | Desktop | Mobile |
|---|---|---|---|
| Arsip `/campaign` + "Campaign Lainnya" | `CampaignArchiveCardDesignId` (§ 14m) — tambah `"2"` | Grid 3 kolom (kartu Capsule) | **List** (reuse `CampaignCardList` yang sudah ada — sama seperti Desain 1, cuma tampilan grid desktop yang beda per desain, mobile-list infrastruktur dibagi) |
| Section Campaign landing page | `CampaignsSectionDesignId` (§ 11b) — tambah `"4"`, label "Modern Capsule" | Grid 3 kolom (kartu Capsule) | **Slider horizontal** (scroll-snap, pola sama persis `campaigns-design-1.tsx` yang sudah dibangun untuk Desain 1 Klasik) |

Dua registry ini **tetap independen** (lihat tabel "Dua registry desain campaign" di § 14m) — admin
bisa pilih Desain 2 di `/donasi/pengaturan` (arsip) tanpa memengaruhi section landing page, dan
sebaliknya. Yang disatukan cuma KOMPONEN KARTU-nya (`CampaignCardCapsule`) — dipakai bersama oleh
kedua manifestasi supaya tidak ada 2 implementasi visual yang sama persis.

**Field data baru — `CampaignCardData.donorCount: number`** (aditif, tidak mengubah field lain):
```typescript
// lib/campaign-card-templates.ts
export type CampaignCardData = {
  // ...field existing tidak berubah (termasuk infoBlock dari § 14k)...
  donorCount: number;   // jumlah transaksi donasi paid — dual-source, lihat resolver di bawah
};
```
`donorCount` adalah **jumlah transaksi**, bukan strict distinct-by-identity (konsisten dengan
donor list yang sudah ada di halaman detail campaign — juga tidak dedup by identity, lihat
lesson "Donasi = Alur Cart Universal, Qurban = Variasi Hewan" di CLAUDE.md).

**Batch resolver — dual-source, sama prinsip dengan `resolveQurbanInfoBlocks`** (baru,
`lib/campaign-donor-count.ts`):
```typescript
export async function resolveDonorCounts(
  tenantClient: TenantDb,
  campaignIds:  string[],
): Promise<Map<string, number>> {
  // Source 1 (legacy): donations JOIN payments WHERE source_type='donation' AND status='paid'
  //   GROUP BY donations.campaign_id
  // Source 2 (cart, sumber utama): invoice_items JOIN invoices WHERE invoices.status='paid'
  //   AND invoice_items.item_type='donation' AND invoice_items.item_id IN (campaignIds)
  //   GROUP BY invoice_items.item_id
  // → jumlahkan count dari kedua source per campaignId, kembalikan sebagai Map
}
```
Kolom yang sudah diverifikasi manual sebelum coding (bukan tebakan): `payments.sourceType`,
`payments.sourceId`, `payments.status` (enum termasuk `"paid"`); `invoiceItems.itemType`,
`invoiceItems.itemId`, `invoices.status` (enum termasuk `"paid"`); `donations.campaignId`.

**`donorCount` ditambahkan ke SEMUA 3 titik fetch yang sudah ada `infoBlock`** (§ 14k) — archive
`/campaign`, related "Campaign Lainnya", dan `CampaignsSection` fetch layer — satu tambahan batch
query per titik, pola sama `qurbanInfoMap`.

**Komponen baru `CampaignCardCapsule`** (`components/website/public/campaign-cards/campaign-card-capsule.tsx`):
```
┌─────────────────────────────┐
│ [ Cover, rounded-3xl atas ]  │  ← lebih membulat dari Desain 1 (rounded-xl) — sesuai nama
│                    Kategori ▸│  ← badge kanan-atas SAJA (tidak ada badge urgensi kiri-atas)
│                               │
│ Judul campaign (bold, lg)     │
│ Deskripsi singkat (line-clamp)│
│                               │
│ Rp 78.500.000    dari Rp 120jt│  ← <CampaignCardInfoBlock info={infoBlock} layout="grid" />
│ ▓▓▓▓▓▓▓░░░░                   │     (REUSE § 14k — qurban otomatis dapat harga+ketersediaan
│                               │      di sini juga, bukan progress bar, tanpa kode tambahan)
│ 🕐 24 hari lagi  👥 1.240 donatur│  ← baris meta baru, HANYA untuk info.kind==="progress"
│                               │     (qurban: skip donorCount, "hari lagi" tetap tampil kalau ada)
│ [   Donasi Sekarang   ]       │  ← CTA full-width, teks "Pilih Hewan" untuk qurban
└─────────────────────────────┘
```
- Warna/font 100% CSS variable tema tenant (`bg-card`, `text-foreground`, `text-muted-foreground`,
  `bg-primary`) — BUKAN warna hardcoded sumber (`bg-white`, `text-ink`, `text-ink-soft`, dst),
  sesuai aturan `design-refs/README.md`.
- Info block area **REUSE `<CampaignCardInfoBlock>` dari § 14k** — bukan reimplementasi progress
  bar sendiri. Ini otomatis memberi Desain 2 dukungan qurban (harga+chip+slot) tanpa kode
  tambahan, karena infoBlock sudah polimorfik.

**CTA di dalam card yang sudah jadi `<a>` — pola baru, tidak ada precedent sebelumnya**: SEMUA
card existing (`CampaignCardGrid/List/Ringkas`, `ProductCard*`, `EventCard*`) adalah satu `<a>`
besar tanpa elemen interaktif di dalamnya. Card Capsule butuh tombol CTA visual di dalam card yang
sama — nested `<a>`/`<button>` di dalam `<a>` adalah HTML tidak valid. **Keputusan**: CTA
dirender sebagai `<span className="btn btn-primary btn-md w-full">` (bukan `<a>`/`<button>`
sungguhan) — murni visual, mengikuti "Cara 1 — CSS class langsung... untuk HTML/JSX non-interaktif"
dari sistem Public Button (CLAUDE.md § Public Button System). Klik di mana saja pada card
(termasuk area tombol) tetap navigasi ke halaman detail via `<a>` pembungkus — tombol bukan
elemen klik terpisah, murni sinyal visual "ini yang bisa diklik" seperti card lain yang sudah ada.

**File yang akan dibuat**:
```
lib/campaign-donor-count.ts                                            → resolveDonorCounts()
components/website/public/campaign-cards/campaign-card-capsule.tsx     → kartu Capsule
components/website/public/campaign-cards/campaign-archive-cards-design-2.tsx → grid desktop/list mobile
components/website/public/sections/campaigns/campaigns-design-4.tsx    → grid desktop/slider mobile
```

**File yang akan diubah**:
```
lib/campaign-card-templates.ts        → CampaignCardData += donorCount
lib/campaign-archive-card-designs.ts  → += "2", label "Modern Capsule"
lib/campaigns-section-designs.ts      → += "4", label "Modern Capsule"
campaign-archive-cards.tsx            → case "2" → CampaignArchiveCardsDesign2
campaigns-section.tsx                 → case "4" → CampaignsDesign4; fetchCampaigns += donorCount
campaign/page.tsx                     → resolveDonorCounts + isi donorCount di map
campaign/[slug]/page.tsx              → sama untuk relatedCampaigns
```

**Urutan implementasi**:
```
Step MC1: resolveDonorCounts() + CampaignCardData.donorCount + isi di 3 titik fetch
Step MC2: CampaignCardCapsule (reuse CampaignCardInfoBlock § 14k untuk area progress/qurban)
Step MC3: CampaignArchiveCardsDesign2 (grid Capsule desktop / CampaignCardList mobile)
          + registry campaign-archive-card-designs.ts += "2" + dispatcher case
Step MC4: CampaignsDesign4 (grid Capsule desktop / slider mobile, copy pola campaigns-design-1.tsx)
          + registry campaigns-section-designs.ts += "4" + dispatcher case
Step MC5: tsc --noEmit + build, verifikasi 0 error; cek manual /donasi/pengaturan
          menampilkan 2 opsi desain, keduanya bisa dipilih dan tersimpan
```

**Temuan tambahan di luar rencana awal — `CampaignsEditor` tidak pernah punya picker Design
Layout**: saat mengerjakan Step MC4, ditemukan `CampaignsEditor` (`section-editors.tsx`, editor
section builder landing page) TIDAK PERNAH mendestructure `variant`/`onVariantChange` dari
`EditorProps` — berbeda dari `HeroEditor`/`PostsEditor`/`ModulesEditor` yang semuanya punya blok
"Design Layout" picker. Artinya sejak `CampaignsSectionDesignId` registry dibuat (§ 11b, 3 desain:
Grid Donasi/Campaign Unggulan/Daftar Donasi), admin **tidak pernah punya cara memilih desain
mana pun dari UI** — section baru selalu diam-diam terkunci ke Desain 1 (default `variant: "1"`
dari `createSection()`). Ini bug pre-existing, bukan diperkenalkan sesi ini — tapi kalau tidak
difix sekaligus, Desain 4 "Modern Capsule" yang baru dibangun juga tidak akan pernah bisa dipilih
admin, membuat pekerjaan Step MC4 sia-sia dari sisi UI. **Fix**: tambah blok "Design Layout"
picker ke `CampaignsEditor`, pola identik Hero/Posts/Modules — sekarang admin bisa pilih ke-4
desain section Campaign dari UI section builder.

**Realisasi**: rencana MC1–MC5 diikuti tanpa deviasi lain selain temuan `CampaignsEditor` di
atas. `resolveDonorCounts()` (`lib/campaign-donor-count.ts`) — 2 query batch (legacy `donations`+
`payments`, cart `invoiceItems`+`invoices`), dijumlahkan per campaignId ke satu Map, dipanggil di
3 titik fetch existing (archive, related, section builder). CTA "Donasi Sekarang"/"Pilih Hewan"
di `CampaignCardCapsule` pakai `<span className="btn btn-primary btn-md btn-full">` (visual saja,
bukan elemen interaktif — precedent baru untuk CTA di dalam card, lihat penjelasan di atas).

**Evaluasi user pasca-implementasi — 2 bug ditemukan, keduanya sudah difix**:

1. **Deskripsi tampil sebagai JSON Tiptap mentah** — `CampaignCardCapsule` adalah kartu campaign
   PERTAMA yang benar-benar merender `description` (Grid/List/Ringkas existing tidak pernah
   menampilkan deskripsi sama sekali, jadi bug ini baru bisa muncul sekarang). Fix:
   `tiptapToPlainText(campaign.description)` dari `lib/seo.ts` (sudah ada sejak fix SEO event) —
   pola yang sama berulang kali muncul di project ini (`renderBody` untuk render HTML lengkap,
   `tiptapToPlainText` untuk plain text ringkas) — field manapun yang diisi via Tiptap editor
   TIDAK PERNAH boleh di-render langsung sebagai string.
2. **Section landing page belum menampilkan Desain 4 setelah dipilih+disimpan** — root cause
   BUKAN bug di picker (`CampaignsEditor`/`landing-builder.tsx` plumbing generik terverifikasi
   benar, identik dengan Hero/Posts/Modules yang sudah berfungsi). Root cause: `updatePageAction`
   (server action yang dipanggil form builder landing page) **tidak pernah** `revalidatePath` ke
   halaman PUBLIK — cuma revalidate 2 path admin (`/app/{slug}/website/pages*`). Beda dengan
   `saveCampaignArchiveDesignAction` (§ 14m) yang eksplisit `revalidatePath(\`/\${slug}/campaign\`)`
   — landing page 100% bergantung ke ISR `revalidate = 60` yang bisa terasa "tidak update" kalau
   dicek dalam <60 detik setelah simpan. **Fix**: `updatePageAction` + `updatePageStatusAction`
   ditambah `revalidatePath(\`/\${slug}\`)` (cover kasus ini homepage) +
   `revalidatePath(\`/\${slug}/\${slug_halaman}\`)` (cover kasus page biasa) — berlaku untuk
   SEMUA section type, bukan cuma Campaigns, karena gap-nya ada di level action bukan di level
   fitur Modern Capsule. **Belum difix** (di luar scope sesi ini, dicatat untuk nanti):
   `createPageAction`/`createPageDraftAction`/`createSingletonPageAction`/`deletePageAction` di
   file yang sama juga tidak revalidate halaman publik — dampaknya lebih kecil (create biasanya
   draft dulu; delete pada page published masih akan kena gap serupa) tapi belum disentuh.

---

### 14o. Desain Kartu Arsip = Satu Sumber Kebenaran untuk "Grid Donasi" Landing — Final

> **Status: SELESAI — diimplementasikan 2026-07-17.** Revisi § 14n setelah user mengoreksi
> kesalahpahaman "Desain 4 terpisah di landing section".

**Prinsip yang dikunci**: setting "Desain Kartu Arsip" (§ 14m — Klasik / Modern Capsule) adalah
**satu sumber kebenaran** untuk tampilan card campaign di mana pun kartu itu berbentuk GRID
generik — arsip `/campaign`, "Campaign Lainnya", **dan** section landing "Grid Donasi" (Desain 1
di `CampaignsSectionDesignId`). Ketiganya otomatis konsisten begitu admin ganti setting di
`/donasi/pengaturan` — tidak ada pilihan kartu terpisah lagi di landing section.

**Section landing lain TIDAK ikut prinsip ini** (dan memang tidak seharusnya) — dikonfirmasi
lewat kalimat user sendiri *"kecuali nanti kita bikin design section donasi yang mengharuskan
atau membutuhkan card custom"*:
- **Desain 2 "Campaign Unggulan"** — TIDAK disentuh. Layout-nya (1 featured besar + 2 kecil di
  samping) sudah punya markup featured sendiri (`campaigns-design-2.tsx`, tidak pernah pakai
  `CampaignCard`/`CampaignCardCapsule` untuk slot featured) — inilah persis skenario "card custom"
  yang dikecualikan user. Tetap independen dari setting arsip.
- **Desain 3 "Daftar Donasi"** — TIDAK perlu diubah. Sudah pakai `<CampaignCard variant="list">`
  yang SECARA STRUKTURAL SAMA dengan `CampaignCardList` yang dipakai mobile-fallback di kedua
  desain arsip (Klasik dan Capsule) — "list" adalah infrastruktur yang sudah dibagi bersama sejak
  § 14n, jadi Desain 3 sudah otomatis konsisten tanpa perlu perubahan kode.

**Perubahan dari § 14n (yang di-revert)**:
- `CampaignsSectionDesignId` **kembali ke 3 opsi** (`["1","2","3"]`) — `"4"` dihapus dari registry.
- `CampaignsDesign4` (komponen) **dihapus total** — bukan disimpan sebagai dead code, karena
  merepresentasikan pendekatan yang salah, bukan cadangan yang mungkin berguna nanti.
- `CampaignsEditor` picker "Design Layout" **tetap ada** (ini bagian yang benar dari § 14n — bug
  pre-existing "admin tidak pernah bisa pilih desain section" tetap perlu difix) — cuma sekarang
  menampilkan 3 opsi lagi, bukan 4.

**Implementasi — `CampaignsDesign1` jadi design-aware**:
```typescript
// campaigns-section.tsx — fetch tambahan HANYA untuk pass ke Desain 1
const donasiSettings   = await getSettings(tenantClient, "donasi");
const archiveDesignRaw = donasiSettings.campaign_archive_design as { design?: string } | undefined;
const cardDesign: CampaignArchiveCardDesignId = CAMPAIGN_ARCHIVE_CARD_DESIGN_IDS.includes(archiveDesignRaw?.design as CampaignArchiveCardDesignId)
  ? (archiveDesignRaw!.design as CampaignArchiveCardDesignId) : "1";
// CampaignsSectionProps += cardDesign (dipakai HANYA oleh CampaignsDesign1, Desain 2/3 abaikan)
```
```tsx
// campaigns-design-1.tsx — dispatch internal berdasarkan cardDesign, bukan hardcode CampaignCard
{cardDesign === "2" ? (
  <CampaignCardCapsule campaign={c} tenantSlug={tenantSlug} />
) : (
  <CampaignCard campaign={c} variant="grid" tenantSlug={tenantSlug} />
)}
```
Berlaku untuk KEDUA blok (desktop grid DAN mobile slider) — kartu yang tampil di slider mobile
juga ikut Capsule kalau itu yang aktif, bukan cuma desktop.

**File yang dihapus**: `components/website/public/sections/campaigns/campaigns-design-4.tsx`.

**File yang diubah**: `lib/campaigns-section-designs.ts` (revert ke 3 ID, update deskripsi Desain
1 jadi menyebut "ikut Desain Kartu Arsip yang aktif"), `campaigns-section.tsx` (fetch
`cardDesign`, hapus dispatch case "4", hapus import `CampaignsDesign4`),
`campaigns-design-1.tsx` (terima prop `cardDesign`, dispatch internal Capsule vs Grid biasa).

**Aturan yang dikunci untuk desain kartu campaign masa depan**: setiap kali ada card style baru
(bukan LAYOUT baru) ditambah ke registry arsip (§ 14m), WAJIB juga otomatis tersedia di section
landing "Grid Donasi" — JANGAN membuat entry registry landing terpisah untuk pilihan card style
yang sama. Registry landing (`CampaignsSectionDesignId`) hanya untuk LAYOUT yang benar-benar
berbeda struktur (featured+kecil, list, dst) — bukan untuk variasi tampilan kartu di dalam grid
generik, itu domainnya registry arsip (§ 14m).

---
## 15. Fitur Qurban

Qurban **bukan entitas terpisah** — ia adalah campaign dengan `campaign_type = 'qurban'`.
Ketika admin membuat campaign bertipe qurban, muncul konfigurasi tambahan: jenis hewan,
harga, stok, dan sistem patungan. Front-end publik menampilkan UI qurban-spesifik.

---

### 15a. Konsep Utama

```
Campaign (campaign_type = 'qurban')
  ├── Periode qurban (TEXT, mis. "1446 H / 2025 M")
  └── Jenis hewan (qurban_animals — tabel baru):
        ├── Domba  → individual, harga tetap, stok N ekor
        ├── Kambing → individual, harga tetap, stok N ekor
        └── Sapi   → bisa individual ATAU patungan (split: 5 atau 7 orang)
                      admin yang tentukan split-nya, bukan user front-end
```

**Alur pesanan qurban:**
```
User pilih jenis hewan → isi atas nama (shohibul qurban) → pilih metode bayar
  → Untuk sapi patungan: masuk ke "grup sapi" yang masih tersedia
  → Satu grup = 1 ekor sapi, total slot = split (5 atau 7)
  → Grup otomatis penuh saat semua slot terisi + terbayar
  → Jika grup habis, buka grup sapi baru (dari stok)
```

---

### 15b. Schema Database — Tabel Baru

#### Tabel `qurban_animals` — jenis hewan per campaign

```sql
CREATE TABLE "{s}".qurban_animals (
  id          UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  campaign_id UUID        NOT NULL REFERENCES "{s}".campaigns(id) ON DELETE CASCADE,
  animal_type TEXT        NOT NULL CHECK (animal_type IN ('domba','kambing','sapi')),
  price       NUMERIC(15,2) NOT NULL,     -- harga per ekor / per slot patungan
  stock       INTEGER     NOT NULL DEFAULT 0, -- jumlah ekor tersedia
  booked      INTEGER     NOT NULL DEFAULT 0, -- sudah dipesan (confirmed + pending)
  split       INTEGER,    -- hanya sapi: 5 atau 7 (null untuk domba/kambing)
  is_active   BOOLEAN     NOT NULL DEFAULT true,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
```

**Aturan:**
- `domba` dan `kambing`: `split = null` — selalu individual
- `sapi`: `split = 5` atau `split = 7` — dikonfigurasi admin, bukan user
- `booked` di-increment saat ada pesanan masuk (pending), de-increment jika dibatalkan
- `available = stock × split - booked` (untuk sapi) atau `stock - booked` (individu)

---

#### Tabel `qurban_sapi_groups` — grup patungan sapi

```sql
CREATE TABLE "{s}".qurban_sapi_groups (
  id           UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  animal_id    UUID        NOT NULL REFERENCES "{s}".qurban_animals(id) ON DELETE CASCADE,
  group_number INTEGER     NOT NULL,   -- urutan grup ke-N dari stok sapi ini
  total_slots  INTEGER     NOT NULL,   -- = animal.split (5 atau 7)
  filled_slots INTEGER     NOT NULL DEFAULT 0,
  is_complete  BOOLEAN     NOT NULL DEFAULT false,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
```

Grup baru dibuat otomatis saat grup sebelumnya penuh.

---

#### Tabel `qurban_participants` — satu slot per peserta

```sql
CREATE TABLE "{s}".qurban_participants (
  id            UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  donation_id   UUID        NOT NULL REFERENCES "{s}".donations(id) ON DELETE CASCADE,
  animal_id     UUID        NOT NULL REFERENCES "{s}".qurban_animals(id),
  sapi_group_id UUID        REFERENCES "{s}".qurban_sapi_groups(id), -- null untuk domba/kambing
  slot_number   INTEGER,    -- posisi di grup sapi (1,2,3,...,split); null untuk individu
  atas_nama     TEXT        NOT NULL,  -- nama shohibul qurban
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
```

**Catatan:** `donation_id` tetap menyimpan identitas pemesan (`donor_name`).
`atas_nama` di `qurban_participants` adalah nama yang diniatkan qurban-nya —
bisa sama dengan pemesan, bisa berbeda (mis. "atas nama almarhum Bapak X").

---

### 15c. Pengaturan Donasi — Biaya Administrasi Penyembelihan

Tambah ke `/donasi/pengaturan` section **Biaya Administrasi Penyembelihan**:

```json
key   = "qurban_config"
group = "donasi"
value = {
  "slaughter_fees": {
    "domba":   150000,
    "kambing": 200000,
    "sapi":    500000
  }
}
```

**Tidak ada `default_prices`** — harga hewan diatur per campaign oleh admin karena berubah tiap tahun.

**`slaughter_fees`**: Biaya administrasi penyembelihan per jenis hewan, berbeda-beda.
Ditambahkan otomatis ke harga hewan saat user checkout.

> Harga hewan = per campaign (di `qurban_animals.price`)
> Biaya penyembelihan = per tenant (di `settings.qurban_config.slaughter_fees`)
> Total pesanan = harga_hewan + slaughter_fee[animal_type]

**`QurbanConfig` type:**
```typescript
export type QurbanConfig = {
  slaughterFees: { domba: number; kambing: number; sapi: number };
};
```

---

### 15d. Akuntansi Qurban

```
Total pembayaran = harga_hewan + slaughter_fee[animal_type]

→ Jurnal saat konfirmasi:
   Debit  Kas / Bank
   Kredit Dana Titipan (harga_hewan)         ← amanah untuk disalurkan
   Kredit Pendapatan Jasa (slaughter_fee)    ← hak organisasi sebagai penyelenggara
```

Dua credit entry berbeda: harga hewan masuk **Dana Titipan** (liabilitas),
biaya penyembelihan masuk **Pendapatan Jasa** (income). Mapping akun di Keuangan → Mapping Akun.

---

### 15e. Perubahan CampaignForm (Admin)

Saat `campaign_type = 'qurban'`:

**Field yang DISEMBUNYIKAN (tidak relevan untuk qurban):**
- Target Nominal — harga ditentukan dari hewan, bukan target uang
- Nominal Tetap — harga sudah fixed per hewan

**Section yang DITAMBAHKAN** di sidebar: **Konfigurasi Hewan Qurban** (card vertikal, fit di sidebar):

```
┌──────────────────────────────────────┐
│  🐑 Domba                    [✓ Aktif]│
│  Harga per ekor: [Rp _________]      │
│  Stok: [__]  Tipe: [Individu]        │
├──────────────────────────────────────┤
│  🐐 Kambing                  [✓ Aktif]│
│  Harga per ekor: [Rp _________]      │
│  Stok: [__]  Tipe: [Individu]        │
├──────────────────────────────────────┤
│  🐄 Sapi                     [✓ Aktif]│
│  Harga per ekor: [Rp 15.000.000]     │
│  Stok: [3_]  Tipe: [Patungan 7 ▼]   │
│  Per orang: Rp 2.142.857 (÷7)        │
└──────────────────────────────────────┘
│  [Simpan Konfigurasi Hewan]          │
```

**Harga per ekor** diisi admin — tidak ada default global (harga berubah tiap tahun).
**Info per orang** muncul otomatis untuk sapi patungan: `price / split` (hanya tampilan, tidak disimpan).
**Sapi bisa pilih**: Individu / Patungan 5 / Patungan 7 — domba & kambing selalu individu.

`QurbanAnimalsEditor` komponen terpisah dari form utama — punya tombol simpan sendiri (bukan bagian dari handleSave campaign). Muncul hanya jika `campaignId` sudah ada (create dulu, baru konfigurasi hewan).

---

### 15f. UI Front-end Publik — Halaman Qurban

```
┌─────────────────────────────────────────────────────────────┐
│  [Cover Campaign]                                           │
│  Qurban 1446 H / 2025 M                                    │
│  [Deskripsi campaign]                                       │
├─────────────────────────────────────────────────────────────┤
│  Pilih Jenis Hewan:                                         │
│                                                             │
│  ┌───────────────┐  ┌───────────────┐  ┌───────────────┐  │
│  │  🐑 Domba     │  │  🐐 Kambing   │  │  🐄 Sapi      │  │
│  │  Rp 2.500.000 │  │  Rp 1.800.000 │  │  Rp 15.000.000│  │
│  │  Stok: 8 ekor │  │  Stok: 3 ekor │  │  7 orang/ekor │  │
│  │  [Pilih]      │  │  [Pilih]      │  │  Slot: 4/7    │  │
│  └───────────────┘  └───────────────┘  └───────────────┘  │
│                                                             │
│  [Setelah pilih hewan:]                                     │
│                                                             │
│  Atas Nama (Shohibul Qurban):                              │
│  [___________________________________]                      │
│  Saya memesan atas nama sendiri [✓]  (auto-isi nama login) │
│                                                             │
│  Biaya Administrasi: Rp 50.000 (ditambahkan otomatis)      │
│  Total: Rp 2.550.000                                        │
│                                                             │
│  Nama Pemesan: [___________________]                        │
│  Telepon:      [___________________]                        │
│  Metode Bayar: [Transfer ▼]                                 │
│                                                             │
│  [Pesan Qurban]                                             │
└─────────────────────────────────────────────────────────────┘
```

**Sapi patungan** — harga per orang dihitung otomatis:
```
  🐄 Sapi (Patungan 7 Orang)
  Slot tersisa: 3 dari 7
  Harga per orang: Rp 2.142.857  (15.000.000 ÷ 7)
  + Biaya Administrasi Penyembelihan: Rp 500.000
  Total: Rp 2.642.857
```

**Biaya penyembelihan** per jenis hewan diambil dari `settings.qurban_config.slaughter_fees[animalType]`.
Ditampilkan terpisah — jika 0 maka tidak ditampilkan.

---

### 15g. Logika Slot Sapi Patungan

```
Saat user pesan sapi patungan:
1. Cari grup aktif (is_complete = false) untuk animal_id ini
   → Ada → tambahkan ke grup tersebut (slot_number = filled_slots + 1)
   → Tidak ada → buat grup baru (jika booked/split < stock)
2. Increment qurban_sapi_groups.filled_slots
3. Jika filled_slots == total_slots → set is_complete = true
4. Increment qurban_animals.booked

Saat pembayaran dibatalkan:
1. Hapus qurban_participants record
2. Decrement filled_slots di grup
3. Jika grup was_complete → set is_complete = false (reopened)
4. Decrement qurban_animals.booked
```

Validasi sebelum accept pesanan:
```
Domba/Kambing: qurban_animals.booked < qurban_animals.stock
Sapi:          total_slots_available > 0
               (= stock × split - total filled across all groups)
```

---

### 15h. Server Actions Baru

```typescript
// Di donasi/actions.ts — tambahan qurban
saveQurbanConfigAction(slug, config: QurbanConfig)
  → upsertSetting(tenantClient, "qurban_config", "donasi", config)

saveQurbanAnimalsAction(slug, campaignId, animals: QurbanAnimalInput[])
  → delete existing + insert new (atau diff update)

createQurbanOrderAction(slug, data: QurbanOrderData)
  → validasi stok + slot
  → generate donation + payment record
  → buat/update qurban_sapi_groups (jika sapi)
  → insert qurban_participants
```

---

### 15i. Urutan Implementasi

```
Step Q1: Schema
  - DDL + Drizzle: qurban_animals, qurban_sapi_groups, qurban_participants
  - Settings: qurban_config key

Step Q2: Pengaturan admin (/donasi/pengaturan)
  - Section "Pengaturan Qurban": default harga + admin fee
  - saveQurbanConfigAction

Step Q3: CampaignForm — section Konfigurasi Qurban
  - Muncul saat campaign_type = 'qurban'
  - Input per hewan: harga, stok, split (sapi)
  - saveQurbanAnimalsAction

Step Q4: Front-end publik halaman qurban
  - Pilih hewan card (stok realtime)
  - Form: atas nama + pemesan + metode bayar
  - Sapi: tampil info slot grup
  - createQurbanOrderAction

Step Q5: Admin — manajemen pesanan qurban
  - List peserta per hewan per campaign
  - View grup sapi + siapa saja di tiap grup
  - Konfirmasi bayar (existing confirmDonationAction + tambah admin_fee split)
```

---

## 16. Status Implementasi

| Fitur | Status |
|-------|--------|
| Schema tabel (campaign_categories, campaigns, donations, donation_sequences) | ✅ Done |
| SEO kolom di campaigns | ✅ Done |
| CRUD Campaign | ✅ Done |
| CRUD Kategori Campaign | ✅ Done |
| Create-on-save (tidak pre-create) | ✅ Done |
| Slug auto-generate + slugEdited flag | ✅ Done |
| Input donasi manual (admin) | ✅ Done |
| Konfirmasi donasi → Dana Titipan | ✅ Done |
| Cancel donasi | ✅ Done |
| Halaman detail campaign + progress bar | ✅ Done |
| Halaman detail transaksi | ✅ Done |
| List transaksi semua campaign | ✅ Done |
| SeoPanel di CampaignForm | ✅ Done |
| **Pengaturan Donasi** — rekomendasi nominal (Step D1–D3) | ✅ Done |
| **default_amount** per campaign + schema | ✅ Done |
| CampaignCardData + 3 variant (grid/list/ringkas) | ✅ Done |
| CampaignsSection (3 design) + fetch layer | ✅ Done |
| "campaigns" di SECTION_TYPES + section editor + wireframe | ✅ Done |
| Archive `/{slug}/campaign` — filter type + kategori | ✅ Done |
| Detail `/{slug}/campaign/{slug}` — donasi reguler + qurban unified | ✅ Done |
| CampaignDetailClient — alur cart universal (addToCartAction) | ✅ Done |
| Qurban = variasi hewan, atas nama di notes, slot assign saat konfirmasi | ✅ Done |
| Instruksi bayar pasca submit → universal checkout | ✅ Done (via keranjang) |
| Sertifikat PDF donasi | 🔲 Belum |
| Kirim email sertifikat | 🔲 Belum |
| **Fitur Qurban** — arsitektur selesai (Section 15) | ✅ Done |
| Qurban Step Q1 — schema (3 tabel + settings group) | ✅ Done |
| Qurban Step Q2 — pengaturan admin harga + admin fee | ✅ Done |
| Qurban Step Q3 — CampaignForm konfigurasi hewan | ✅ Done |
| Qurban Step Q4 — front-end publik (arsip + detail + form order) | ✅ Done |
| Qurban Step Q5 — admin peserta qurban di detail campaign | ✅ Done |
| **Donasi via Keranjang — tracking di campaign detail + transaksi** | ✅ Done |
| `collected_amount` sync saat invoice paid (cart-based) | ✅ Done |
| 4-box financial summary campaign (Terkumpul/Target/Disalurkan/Sisa) | ✅ Done |
| Riwayat penyaluran (disbursements) di campaign detail | ✅ Done |
| `CartDonationsTable` di `/donasi/transaksi` (donasi via keranjang) | ✅ Done |
| `/akun/transaksi` — ikon Heart untuk item donasi | ✅ Done |
| **Donasi Rutin** — perencanaan lengkap (Section 12) | 📋 Terdokumentasi |
| Donasi Rutin Step R1–R7 — implementasi | 🔲 Belum |
| Export CSV laporan | 🔲 Belum |
| Grafik donasi per bulan | 🔲 Belum |

---

## 17. Lessons Learned

### Arsitektur payment terpisah dari donations
Amount dan status tidak disimpan langsung di `donations` — melainkan di tabel `payments`
universal (`source_type='donation'`). Ini konsisten dengan modul Toko (orders) dan memungkinkan
satu donasi punya riwayat pembayaran (misal bayar ulang setelah batal).

### Dana Titipan bukan Pendapatan
Donasi yang masuk dicatat ke akun Dana Titipan (liabilitas, bukan pendapatan).
Ini penting untuk akuntansi nirlaba yang benar — uang baru jadi pendapatan saat disalurkan.
Dependency: mapping akun harus dikonfigurasi di Keuangan → Settings.

### atomic `collected_amount`
Jangan `SELECT lalu UPDATE` untuk increment — gunakan `sql\`collected_amount + ${amount}\``.
Race condition di transaksi bersamaan bisa menyebabkan angka salah.

### `ogImageUrl` di SeoValues selalu null dari server
`SeoValues.ogImageUrl` adalah field runtime untuk preview di form (tidak disimpan ke DB).
Di edit page, pass `ogImageUrl: null` — form akan load URL dari `ogImageId` jika perlu preview.

### Kategori campaign vs campaignType
Jangan campur dua konsep:
- `campaignType` = jenis syariat (enum tetap: donasi/zakat/wakaf/qurban)
- `categoryId` = tema program (FK fleksibel: Sosial, Kesehatan, dll — bisa tambah kapan saja)

### Cover image edit page wajib `publicUrl(slug, path)`
`media.path` adalah raw MinIO path (`general/2026/05/file.webp`) — bukan URL.
Jika langsung dipakai sebagai `src`, browser mengira itu path relatif → 404.
Fix: `coverUrl = media ? publicUrl(slug, media.path) : null` — identik dengan post edit page.
**Aturan**: selalu wrap `media.path` dengan `publicUrl()`. Hanya `media.url` dan JSONB
`images[].url` dari MediaPicker yang sudah berupa full URL dan tidak perlu wrap.

### Tenant existing wajib migration manual untuk kolom + constraint baru
Kolom yang ditambahkan setelah tenant di-provisioning tidak otomatis ada di DB tenant lama.
Wajib jalankan `ALTER TABLE` manual. Kolom yang perlu dimigrasikan di sesi ini:
`campaigns.default_amount`, `campaigns.gallery`, dan `settings` CHECK constraint group `donasi`.

> **Catatan (2026-08-25)**: saat sesi ini ditulis, praktiknya masih menumpuk semua `ALTER
> TABLE` tenant existing ke satu file ad-hoc (`docs/migration-tenant-pc-ikpm-jogjakarta.sql`,
> sekarang sudah dijalankan + dihapus). Praktik SAAT INI: setiap perubahan schema dapat file
> migration bernomor sendiri di `packages/db/migrations/NNNN_*.sql`, dijalankan via
> `DO $$ ... LOOP` ke semua tenant aktif — lihat migration terbaru untuk polanya.

### Settings group baru wajib ditambah di tiga tempat
Saat menambah group settings baru (misal `donasi`), wajib update ketiganya sekaligus:
1. `packages/db/src/schema/tenant/settings.ts` → `SETTING_GROUPS` array
2. `packages/db/src/helpers/create-tenant-schema.ts` → DDL CHECK constraint
3. Migration bernomor baru di `packages/db/migrations/` → `ALTER TABLE ... DROP/ADD CONSTRAINT`
   untuk tenant yang sudah ada (pola `DO $$ LOOP` per tenant aktif, lihat migration terbaru)
Melewatkan salah satu → TypeScript error atau runtime `23514` constraint violation.

### Route conflict public vs dashboard — selalu pakai URL berbeda

`(public)/[tenant]/donasi` dan `(dashboard)/[tenant]/donasi` resolve ke URL yang sama → Build Error.
Fix: public pages dipindah ke `/campaign` (pattern sama seperti `/toko` → `/produk`).
**Aturan**: setiap kali buat halaman publik, cek dulu apakah nama route sudah dipakai di dashboard.

### Qurban: tidak ada harga default global — harga per campaign

Harga hewan qurban berubah setiap tahun (tergantung harga pasar). Tidak ada gunanya menyimpan
"harga default" di settings. Yang ada di settings hanya **biaya administrasi penyembelihan** per hewan
(`slaughter_fees`) yang relatif stabil.
`QurbanConfig.slaughterFees: { domba, kambing, sapi }` — bukan `defaultPrices`.

### Qurban: harga per orang dihitung client-side, tidak disimpan

`price_per_slot = animal.price / animal.split` — dihitung di UI, bukan di DB.
Simpan hanya `price` (total per ekor) dan `split`. Harga per orang adalah derived value.
Berlaku untuk display di admin editor maupun front-end publik.

### CampaignForm: field conditional per campaign_type

Field yang tidak relevan untuk tipe tertentu harus disembunyikan, bukan hanya di-disable:
- `campaignType === "qurban"` → sembunyikan Target Nominal dan Nominal Tetap
- Ini mencegah admin mengisi field yang tidak akan dipakai dan menyebabkan kebingungan

### QurbanAnimalsEditor: card vertikal lebih baik dari table di sidebar

Sidebar form campaign lebarnya ~288px — table multi-kolom tidak fit dan sulit dibaca.
Solusi: card vertikal per hewan (satu card = satu jenis hewan), stacked ke bawah.
Tiap card memuat: toggle aktif, input harga, input stok, select tipe patungan, info harga per orang.
**Prinsip**: pilih layout berdasarkan lebar kontainer, bukan kebiasaan.

### Status campaign: dropdown bebas, bukan cycle paksa
Status campaign bisa pindah ke nilai apapun langsung — tidak perlu urutan draft→active→closed→archived.
Implementasi: `<select>` native di header form, nilai disimpan bersamaan tombol "Simpan".
Tidak butuh `toggleCampaignStatusAction` di UI (action bisa tetap ada untuk programmatic use).
Prinsip: jangan paksa admin mengikuti alur yang tidak mereka butuhkan.

### Admin responsive (mobile) — modul kedua setelah Event (2026-09-08)
Pola identik dengan `docs/arsitektur-event.md` § "RENCANA — Modul Event Responsive (Mobile)" —
baca di sana untuk alasan lengkap kenapa dibagi 3 tingkat effort (nav full fix, tabel biasa
cukup scroll, cuma satu halaman yang layak "super responsive"). Ringkasan yang dieksekusi di
modul Donasi:
- `components/donasi/donasi-nav.tsx` + `donasi/layout.tsx` — jadi strip horizontal-scroll di
  mobile, kolom vertikal di desktop. Copy pola persis dari `event-nav.tsx`.
- `campaign-list-client.tsx` + 3 tabel di `donasi/campaign/[id]/page.tsx` (donasi langsung,
  donasi via keranjang, penyaluran) — `overflow-hidden` → `overflow-x-auto` + `min-w` supaya
  bisa discroll, bukan ke-clip.
- `donasi/transaksi/page.tsx` — SUDAH benar dari awal (`overflow-x-auto`), tidak disentuh.
- `campaign-category-manage-client.tsx` — list `divide-y`, bukan `<table>`, tidak ada masalah
  overflow horizontal, tidak disentuh.
- `campaign-form.tsx` punya `overflow-hidden` juga TAPI itu bukan tabel — itu shell layout
  editor (`flex flex-1 overflow-hidden` + panel dalam `overflow-y-auto` sendiri-sendiri),
  overflow-hidden di situ memang benar, jangan diubah kalau audit modul lain nemu pola serupa.

**Susulan (2026-09-08)**: shell editor `campaign-form.tsx` di atas TERNYATA juga perlu dibikin
responsive (sidebar `w-72` selalu nempel di samping, tidak ada logic mobile) — sudah diperbaiki
mengikuti pola identik dengan `event-form.tsx`. Detail lengkap alasan+cara di
`docs/arsitektur-event.md` § "Susulan — Layout Create/Edit juga responsive", jangan diduplikasi
di sini.
