# Arsitektur Modul Dokumen

> Status: **Step 1 (Schema) ✅ | Step 2 (CRUD + Routes + Components) ✅ | Step 3 (Versioning) ✅ | Step 4 (File Proxy + PDF Viewer) ✅ | Step 5 (Halaman Publik) ✅**

## Konsep

Modul Dokumen adalah sistem penyimpanan dokumen resmi organisasi — SOP, laporan kegiatan, SK pelantikan,
pedoman, dll. Setiap dokumen punya kategori hierarkis, riwayat versi, dan visibilitas (internal/publik).

### Perbedaan dengan Media Library
| | Media Library | Modul Dokumen |
|---|---|---|
| Tujuan | Aset visual (foto, gambar) untuk konten | Dokumen resmi organisasi (.pdf, .docx) |
| Struktur | Flat (module + folder date) | Hierarkis (kategori bertingkat) |
| Versi | Tidak ada | Ada — arsip versi lama tetap disimpan |
| Visibilitas | Selalu internal | Internal atau Publik |
| Preview | Gambar inline | PDF viewer popup |
| Akses publik | Tidak | Ya — via halaman publik + API |

---

## Entitas Database

### 1. `document_categories` — Kategori hierarkis

```
id, name, slug
parent_id FK → document_categories (nullable, self-referential)
sort_order INTEGER DEFAULT 0
created_at
```

Hierarki tidak dibatasi level — praktiknya 2–3 level sudah cukup.
Contoh:
```
Laporan
  ├── Laporan Kegiatan
  └── Laporan Keuangan
SOP
  ├── SOP Sekretaris
  └── SOP Bendahara
SK (Surat Keputusan)
Pedoman
```

### 2. `documents` — Dokumen utama

```
id, title, description (nullable)
category_id FK → document_categories (nullable)
visibility: internal | public
current_version_id FK → document_versions (nullable — null saat baru dibuat)
tags TEXT[] (nullable — label bebas)
created_by FK → public.members (nullable)
created_at, updated_at
```

**Catatan visibilitas:**
- `internal` — hanya user yang login ke tenant (semua role: owner/admin/editor/viewer)
- `public` — siapapun bisa akses via URL publik tanpa login

### 3. `document_versions` — Riwayat versi

```
id
document_id FK → documents (CASCADE DELETE)
version_number INTEGER NOT NULL  -- 1, 2, 3, dst (auto-increment per document)
file_id FK → media.id            -- file di Media Library (MinIO bucket)
file_name TEXT NOT NULL          -- nama file asli untuk display (misal: "SOP-Sekretaris-v2.pdf")
file_size INTEGER                -- bytes, dari media.size
mime_type TEXT                   -- 'application/pdf' | 'application/vnd.openxmlformats...'
notes TEXT (nullable)            -- catatan perubahan versi ini
uploaded_by FK → public.members (nullable)
created_at
```

**Relasi:**
- `documents.current_version_id → document_versions.id` = versi aktif saat ini
- Versi lama tetap ada di tabel — tidak dihapus saat upload versi baru
- Admin bisa restore versi lama dengan update `current_version_id`

---

## Alur Versioning

```
Upload dokumen baru:
  → INSERT documents (current_version_id = null)
  → Upload file ke MinIO via Media Library (module='documents')
  → INSERT document_versions (version_number = 1)
  → UPDATE documents SET current_version_id = version.id

Upload versi baru:
  → Upload file ke MinIO
  → INSERT document_versions (version_number = max(version_number) + 1)
  → UPDATE documents SET current_version_id = new_version.id
  → Versi lama tetap ada, bisa diakses di riwayat

Restore versi lama:
  → UPDATE documents SET current_version_id = old_version.id
```

---

## Struktur Route

```
app/(dashboard)/[tenant]/dokumen/
├── layout.tsx              → dokumen shell: DokumenNav (sub-nav kiri) + slot konten kanan
├── page.tsx                → redirect ke /dokumen/semua
├── semua/
│   └── page.tsx            → list semua dokumen: tabel + search judul + filter kategori + filter visibilitas
├── new/page.tsx            → form tambah dokumen baru (DokumenForm: upload file + metadata)
├── [id]/
│   ├── page.tsx            → detail dokumen: info + preview + riwayat versi + tombol aksi
│   └── edit/page.tsx       → edit metadata dokumen (judul, kategori, visibilitas, deskripsi)
└── kategori/
    └── page.tsx            → CRUD inline kategori (tree view, drag-reorder)

app/(public)/[tenant]/dokumen/view/[id]/page.tsx
  → halaman publik dokumen (hanya untuk visibility=public)
  → info dokumen + tombol download/view PDF
  → URL: `{appUrl}/{tenant}/dokumen/view/{id}` (prefix `view/` menghindari konflik path dengan dashboard)

app/api/documents/[id]/file/route.ts
  → GET: stream file dari MinIO
  → Auth check: internal → wajib login; public → bebas
  → Proxy stream agar URL MinIO tidak terekspos langsung
```

---

## Server Actions (dokumen/actions.ts)

```typescript
// Dokumen
createDocumentAction(slug, data: DocumentData)
  → INSERT documents + INSERT document_versions (version 1)

updateDocumentAction(slug, docId, data: Partial<DocumentData>)
  → UPDATE metadata saja (judul, kategori, visibilitas, deskripsi)

uploadNewVersionAction(slug, docId, { fileId, fileName, fileSize, mimeType, notes })
  → INSERT document_versions (version_number + 1) + UPDATE current_version_id

restoreVersionAction(slug, docId, versionId)
  → UPDATE documents SET current_version_id = versionId

deleteDocumentAction(slug, docId)
  → DELETE document_versions (CASCADE via FK) + DELETE documents

// Kategori
createDocumentCategoryAction(slug, { name, slug, parentId })
updateDocumentCategoryAction(slug, categoryId, { name, slug, parentId, sortOrder })
deleteDocumentCategoryAction(slug, categoryId)
  → guard: tidak ada dokumen di kategori ini (termasuk subcategori)
```

### Type DocumentData
```typescript
type DocumentData = {
  title:      string;
  description?: string | null;
  categoryId?: string | null;
  visibility: "internal" | "public";
  tags?:      string[];
  // File — wajib saat create, opsional saat edit
  fileId?:    string;   // media.id dari MediaPicker/upload
  fileName?:  string;
  fileSize?:  number;
  mimeType?:  string;
  versionNotes?: string;
};
```

---

## Komponen

```
components/dokumen/
├── dokumen-nav.tsx               → sub-nav kiri: Semua Dokumen, Kategori
├── dokumen-form.tsx              → form create/edit: upload file + metadata + MediaPicker
├── dokumen-list-client.tsx       → tabel list + search + filter + tombol tambah
├── dokumen-version-history.tsx   → riwayat versi: list version + tombol restore + download per versi
├── dokumen-pdf-viewer.tsx        → modal popup: <iframe> PDF viewer (hanya untuk mime PDF)
├── dokumen-category-client.tsx   → CRUD kategori inline dengan tree view
└── dokumen-file-upload.tsx       → komponen upload file (PDF/DOCX via MediaPicker, filter mime)
```

### DokumenForm Layout
```
[Header: ← Dokumen | tombol Simpan]
[Main area]
  Judul dokumen
  Deskripsi (textarea, opsional)
  Upload File
    └── MediaPicker (filter: .pdf, .docx, .doc)
        atau drag-drop langsung upload ke MinIO
  Catatan versi (opsional — "Apa yang berubah di versi ini?")
[Sidebar 288px]
  Visibilitas (Internal / Publik) — pill toggle
  Kategori (Combobox hierarkis)
  Tags (input bebas, comma-separated)
```

### Halaman Detail Dokumen
```
[Header: judul + badge visibilitas + tombol Edit]
[Preview area]
  PDF: tombol "Lihat PDF" → buka DokumenPdfViewer modal
  DOCX: tombol "Download" saja (tidak bisa preview inline)
[Info]
  Kategori · Tanggal upload · Ukuran file · Format
[Tombol aksi]
  Download versi aktif · Upload Versi Baru
[Riwayat Versi]
  v3 (aktif) · v2 · v1 — per versi: tanggal + catatan + download + Restore
```

---

## PDF Viewer

Pendekatan: `<iframe src="/api/documents/[id]/file?slug=">` di dalam shadcn Dialog.
- Browser modern render PDF native dalam iframe tanpa library tambahan
- DOCX tidak bisa preview → hanya tombol download
- Mobile: iframe PDF bisa tidak mulus di beberapa browser → tampilkan tombol "Buka di tab baru" sebagai fallback

```tsx
// DokumenPdfViewer
<Dialog open={open} onOpenChange={setOpen}>
  <DialogContent className="max-w-4xl h-[90vh] flex flex-col">
    <DialogHeader>...</DialogHeader>
    <iframe
      src={`/api/documents/${docId}/file?slug=${slug}`}
      className="flex-1 rounded border"
      title={fileName}
    />
  </DialogContent>
</Dialog>
```

---

## API File Proxy

```typescript
// GET /api/documents/[id]/file?slug=
export async function GET(req, { params }) {
  const { id } = params;
  const slug = req.nextUrl.searchParams.get("slug");

  // 1. Fetch dokumen
  const doc = await tenantDb.select().from(schema.documents)...

  // 2. Cek visibilitas
  if (doc.visibility === "internal") {
    const session = await auth.api.getSession({ headers: req.headers });
    if (!session) return Response.json({ error: "Unauthorized" }, { status: 401 });
    const access = await getTenantAccess(slug); // cek akses tenant
    if (!access) return Response.json({ error: "Forbidden" }, { status: 403 });
  }

  // 3. Fetch file dari MinIO via existing getSignedUrl / proxy
  const file = await minioClient.getObject(bucket, path);
  return new Response(file, {
    headers: {
      "Content-Type": doc.mimeType,
      "Content-Disposition": `inline; filename="${doc.fileName}"`,
    },
  });
}
```

---

## Halaman Publik

`app/(public)/[tenant]/dokumen/view/[id]/page.tsx`:
- Server component, tanpa auth
- Cek: tenant aktif + dokumen `visibility=public`
- Jika internal → tampilkan "Dokumen ini tidak tersedia untuk publik" (bukan 404)
- Tampilkan: judul, deskripsi, kategori, info file, tombol Download/Lihat PDF
- URL share: `{appUrl}/{tenant}/dokumen/view/{id}`

---

## Navigasi Sidebar

Dokumen masuk setelah Surat:
```
...
Surat      → /letters
Dokumen    → /dokumen    ← FileText icon
Keuangan   → (belum)
...
```

---

## Implementasi — Roadmap

- [x] **Step 1 — Schema**: tabel `document_categories`, `documents`, `document_versions`; DDL di `create-tenant-schema.ts`; update sidebar
- [x] **Step 2 — CRUD Dokumen + Kategori**: DokumenForm (create + edit), list, kategori inline, server actions
- [x] **Step 3 — Versioning**: upload versi baru, riwayat versi, restore versi lama (dalam Step 2)
- [x] **Step 4 — File Proxy API + PDF Viewer**: `/api/documents/[id]/file`, modal preview PDF (dalam Step 2)
- [x] **Step 5 — Halaman Publik**: `/(public)/[tenant]/dokumen/view/[id]`, share link (dalam Step 2)

---

## Keputusan yang Sudah Dikunci

1. **Isolasi tenant otomatis**: dokumen disimpan di `tenant_{slug}` schema — IKPM Jogja hanya bisa lihat dokumen IKPM Jogja. Tidak perlu logika filter tambahan, sudah dijamin oleh arsitektur multi-tenant.
2. **Visibilitas "internal"**: semua user yang login ke tenant ini (semua role: owner/admin/editor/viewer) bisa lihat. Tidak ada sub-permission antar role untuk visibilitas dokumen.
3. **Visibilitas "public"**: siapapun bisa akses via URL publik tanpa login.
4. **DOCX preview**: tidak diimplementasikan (browser tidak support native) — hanya tombol download.
5. **Soft delete**: permanent delete dengan confirmation dialog.

## Open Questions

1. **Permission upload**: semua user yang login ke tenant bisa upload, edit, dan hapus dokumen — belum ada hirarki role per-tenant. Akan diperketat saat modul User/Role diimplementasikan nanti.

---

## Lessons Learned

### current_version_id: circular FK diselesaikan tanpa constraint
`documents.current_version_id` → `document_versions.id` dan `document_versions.document_id` → `documents.id` membentuk circular reference. Solusi: `current_version_id` adalah plain UUID tanpa FK constraint di DDL. Konsistensi dijaga di application layer (action selalu update `current_version_id` setelah insert version). Pattern ini aman selama tidak ada DELETE tanpa urutan yang benar (version dihapus CASCADE dari document).

### Uploader name: tenant users tidak punya kolom name
`tenant_{slug}.users` hanya punya `betterAuthUserId` — tidak ada `name`. Untuk tampilkan nama uploader perlu:
1. Ambil `betterAuthUserId` dari `tenant.users WHERE id = uploadedBy`
2. Join ke `public.user WHERE id = betterAuthUserId`

Implementasi saat ini skip nama uploader (ditampilkan `null`). Diimplementasikan nanti saat ada helper cross-schema join yang lebih bersih.

### inArray untuk filter array UUID
Drizzle `inArray(column, ids)` adalah cara yang benar untuk `WHERE column = ANY(array)`.
Jangan pakai `sql.raw` dengan spread args — TypeScript tidak bisa inferensikan tipe dan akan error.

### File proxy: Content-Disposition inline vs attachment
`inline` → browser coba render (PDF terbuka di tab). `attachment` → browser download langsung.
Untuk dokumen, gunakan `inline` agar PDF viewer di browser berfungsi. Download tetap bisa via `<a download>` di HTML.

---

## Pengerasan Keamanan (2027-01-01)

| Temuan | Perbaikan |
|---|---|
| `mimeType` kiriman browser dipakai sebagai `Content-Type` saat file disajikan (skrip tersimpan) | Server mengambil jenis, ukuran, dan nama dari baris `media`; hanya PDF/DOC/DOCX. Rute file hanya menyajikan jenis dalam daftar itu, selain PDF selalu diunduh, plus `nosniff` |
| Isi file tidak diperiksa saat unggah | PDF/DOC/DOCX wajib cocok dengan tanda awal filenya (`lib/document-file.ts`) |
| Visibilitas selain `"internal"` dianggap publik | Rute file hanya menganggap `"public"` sebagai publik; aksi simpan memaksa nilai `public`/`internal` |
| Pulihkan versi tidak memeriksa pemilik versi | Versi wajib milik dokumen itu; halaman publik juga menyaring `document_id` |
| Versi lama dokumen publik bisa diunduh tanpa login | Selain versi aktif wajib login + akses Dokumen |
| Halaman dashboard hanya dijaga layout | Tiap halaman memeriksa hak akses sendiri |
| DOCX ditawarkan tetapi ditolak server | DOC/DOCX diterima (DOCX wajib berisi struktur Word) |
| Nama unduhan bisa disamarkan (`.msi`, `.apk`) | Akhiran nama mengikuti jenis yang diakui |
| Hak hapus Media bisa menghapus file dokumen | Ditolak selama dipakai versi dokumen |
| `module` unggah bebas; cache publik 1 jam; nama kategori internal di pemilih tautan | Daftar putih; 60 detik; hanya kategori berdokumen publik |

Audit `security-auditor` 2027-01-01: 0 Critical/High. **Terbuka (di luar modul):** SVG unggahan disimpan apa adanya di
bucket publik (skrip berjalan di domain MinIO, bukan domain aplikasi).

## Penyimpanan Privat Dokumen (DEPLOYED 2027-01-01, file lama sudah dipindah)

**Masalah:** file dokumen berada di bucket `tenant-{slug}` yang bisa dibaca siapa pun yang tahu tautannya, termasuk dokumen
internal. Tautannya terlihat di Media Library oleh pengurus tanpa akses Dokumen, dan file tetap ada setelah dokumen dihapus.

**Rancangan:** SEMUA file dokumen (publik maupun internal) disimpan di `private-{slug}` (`uploadPrivate`/`getPrivate`/
`deletePrivate` sudah ada di `lib/minio.ts`). Satu-satunya pintu baca = `/api/documents/[id]/file`. Satu tempat untuk
semua visibilitas berarti mengubah publik/internal tidak perlu memindahkan file.

1. Migration: `document_versions` + kolom `private_key TEXT`; `file_id` boleh NULL (cek batasan yang ada).
2. Unggah lewat rute baru `/api/documents/upload` (izin `canEdit(dokumen)`, maks. 20 MB, periksa tanda awal file).
   Tidak membuat baris `media`, jadi tidak muncul di Media Library. Kunci: `documents/{tahun}/{bulan}/{uuid}.{ext}`.
   Server mengembalikan kunci; aksi simpan wajib memvalidasi bentuk kunci itu, bukan menerima path bebas.
3. Rute file: `private_key` ada → `getPrivate`; tidak ada → jalur lama (sementara, selama pemindahan).
4. Skrip pemindahan per tenant, aman dijalankan ulang: salin ke bucket privat → verifikasi ukuran → isi `private_key` →
   baru hapus file publik dan baris `media`, **hanya bila** file itu tidak dipakai di tempat lain (cover, editor, OG image,
   lampiran). Mode uji (tanpa menghapus) dijalankan lebih dulu.
5. Hapus dokumen ikut menghapus file privat semua versinya.
6. Setelah semua pindah: buang jalur lama.

**Syarat keamanan dari audit (wajib dipenuhi saat dikerjakan):**
- Bucket privat juga berisi berkas pengajuan produsen: kunci yang diterima aksi simpan wajib bertanda tangan (HMAC: slug,
  pengguna, kunci, nama, ukuran, jenis, kedaluwarsa), bukan teks bebas. Sekaligus menjaga nama/jenis tetap dari server.
- Panggil `ensurePrivateBucket(slug)` sebelum unggah dan pemindahan; rute file tetap streaming (`getPrivate` memuat ke memori).
- Satu file bisa dipakai banyak versi: isi `private_key` semua versi sebelum menghapus baris `media`.
- "Dipakai di tempat lain" mencakup cover, OG image, galeri, bukti pencairan (termasuk JSON ledger), konten, lampiran;
  file yang dipertahankan dilaporkan karena tetap terbuka.
- Cron pembersih unggahan batal (hanya awalan `documents/`); purge cache Cloudflare bila domain MinIO diproxy; cek
  `MINIO_BUCKETS` di VPS agar bucket privat ikut cadangan.

**Urutan VPS:** cadangan → migration → deploy → skrip mode uji → skrip sungguhan.

**Risiko:** tautan MinIO lama yang sudah dibagikan akan mati (memang tujuannya); tautan yang sempat disalin orang tidak bisa
ditarik sebelum filenya dihapus. Bucket privat harus ikut cadangan.

**Perlu keputusan user:** dokumen dan file yang sudah ada dipindahkan dan dihapus dari Media Library (usulan: ya).

### Runbook VPS (urutan wajib)
1. Cadangan DB **dan** MinIO tepat sebelum mulai. Pastikan `MINIO_BUCKETS` kosong atau memuat `private-{slug}`.
2. Migration `0135_document_private_storage.sql` → `git pull` → build → restart.
3. Di `apps/web`: skrip tanpa argumen (uji) → baca daftar → `--apply` (salin) → cek beberapa dokumen bisa dibuka →
   `--apply --delete`. Daftar `SIMPAN`/`LEWATI`/`TINJAU` ditindaklanjuti manual (Media Library kini mengizinkan
   menghapus file yang sudah punya salinan privat).
4. Crontab harian: `20 3 * * * curl -s -H "x-cron-secret: $CRON_SECRET" https://jalakarta.com/api/cron/cleanup-document-uploads >> /var/log/jalajogja-cron.log 2>&1`
5. Bila domain MinIO lewat Cloudflare proxy: purge cache.

Sesudah langkah `--delete`, mengembalikan kode ke versi lama tidak aman (dokumen hilang dari aplikasi).
Audit putaran 2: 0 Critical/High, 3 Medium + temuan Low ditindaklanjuti.
