# Audit Modul Event (2026-12-26)

Metode: baca kode dan bandingkan dengan `docs/arsitektur-event.md`; audit keamanan oleh `security-auditor` (read-only).
**Belum ada yang diuji di runtime, dan belum ada kode yang diubah.** Path relatif ke `apps/web/`.

## 1. Temuan High

| # | Temuan | Lokasi |
|---|---|---|
| E1 | Event BARU: `requiresMembership` dan `requiresRegistration` tidak ikut disimpan. Tiket "khusus anggota" terbuka untuk siapa saja; admin harus mencentang ulang di halaman edit lalu menyimpan | `event/actions.ts` `createEventAction` (insert tiket awal) |
| E2 | Sertifikat: nama peserta (input publik) dan teks lain disisipkan tanpa escape ke HTML yang dirender Chromium `--no-sandbox` di server (risiko SSRF) | `api/events/[id]/certificate/[regId]/route.ts` |
| E3 | Pendaftaran dicocokkan lewat email yang tidak diverifikasi: pemilik akun dengan email orang lain melihat datanya, tautan daring, tagihan, dan QR check-in asli | `agenda/[slug]/page.tsx`, `akun/event/page.tsx` |
| E4 | Jalur keranjang tidak memeriksa status event, `isActive`, periode jual, kuota, kapasitas. `addToCartAction` menerima tiket apa pun; `quantity` N menagih N kali tetapi membuat 1 pendaftaran | `cart/actions.ts`, `lib/event-registration-sync.server.ts` |
| E5 | Jalur keranjang melewati `requireApproval`: selalu `confirmed`, tautan daring terbuka | `lib/event-registration-sync.server.ts` |
| E6 | `registerForEventAction` tanpa pembatas laju; HP dan email tidak wajib di server: kuota bisa dihabiskan, WA/email tenant bisa dipakai spam | `event/actions.ts` |

## 2. Temuan Medium

| # | Temuan |
|---|---|
| E7 | Invoice dibatalkan tidak membatalkan pendaftaran; yang belum bayar menahan kuota tanpa batas waktu |
| E8 | Pendaftaran dibatalkan tidak membatalkan invoice; bila lalu dibayar, pendaftaran hidup lagi |
| E9 | Konfirmasi pembayaran event: status `rejected`/`cancelled` bisa dikonfirmasi; alur lama tanpa lock (jurnal dobel) |
| E10 | Halaman admin event (detail, check-in, edit) hanya dijaga izin di `layout.tsx` |
| E11 | Tamu yang mengisi email anggota lain membuat pendaftaran atas `memberId` anggota itu |
| E12 | Halaman agenda masih menampilkan QR **teks** (bukan `checkin_token`): dipindai petugas akan ditolak "QR tidak dikenali" |

## 3. Temuan Low

Custom field publik disimpan mentah (bisa menimpa `sourceInvoiceId`); field wajib hanya divalidasi di browser ·
sertifikat tidak mengecek pendaftaran milik event tersebut, PDF di bucket publik dengan nama berbasis nama peserta ·
check-in menerima status `pending` (belum bayar/belum disetujui) · kapasitas event bisa terlewati bila dua tiket berbeda
didaftar bersamaan · cek dobel email peka huruf besar · aksi ubah/hapus item keranjang tidak memeriksa pemilik ·
`generateRegistrationNumber` terekspor dari file `"use server"` · pengingat H-1 membandingkan `starts_at::date`
dengan "besok" versi tenant (acara 00.00–06.59 WIB berpotensi diingatkan sehari lebih awal; tergantung zona DB).

## 4. Yang sudah baik

Semua aksi admin memakai `getTenantAccess` + helper izin; harga tiket dibaca ulang dari DB; alur daftar langsung
memvalidasi status, periode, kuota (dengan lock) dan dobel; tiket khusus anggota dijaga server; token QR divalidasi
per event; tidak ditemukan akses lintas tenant.

## 5. Selisih dokumen dan kode (sudah diluruskan di `arsitektur-event.md`)

Route masih `(dashboard)/[tenant]` dan `/event/[slug]` disebut halaman publik · daftar kolom, aksi, dan komponen
tertinggal · "pendaftaran dari keranjang belum dibuat" padahal sudah · `ticket_id` disebut nullable padahal wajib ·
rencana responsive disebut belum dieksekusi padahal sebagian besar sudah ada di kode.

Belum bisa dipastikan dari repo: status deploy migration 0031/0063 dan apakah cron `event-reminder` terpasang di VPS.

## 6. Rencana perbaikan (menunggu persetujuan)

| Tahap | Isi | Catatan |
|---|---|---|
| 1 | E1, E2, E12, E10 | Kecil, tanpa keputusan produk |
| 2 | E4, E5, E6, E9 + Low terkait: satu fungsi validasi tiket untuk tiga jalur | Perlu keputusan K1, K2 |
| 3 | E3, E11 | Perlu keputusan K3 |
| 4 | E7, E8 | Perlu keputusan K4 |

Keputusan pemilik:
- **K1** — tiket per transaksi lewat keranjang dipaksa 1 (sampai fitur multi-peserta dibuat)? Saran: ya.
- **K2** — pendaftaran wajib HP atau email? Saran: wajib salah satu.
- **K3** — pendaftaran tamu hanya terlihat di akun bila emailnya terverifikasi (Google atau kode)? Saran: ya.
- **K4** — pendaftaran belum bayar gugur otomatis setelah jatuh tempo invoice? Saran: ya, lepas kuota.

Data produksi yang perlu dicek dulu (SELECT saja): event dengan tiket yang seharusnya terbatas (akibat E1),
pendaftaran `pending` yang invoicenya batal, dan tiket yang melebihi kuota.

## 7. Arahan pemilik (2026-12-26)

- Push hanya setelah SEMUA temuan audit modul ini diperbaiki dan teruji.
- Admin tertinggi tenant harus punya otoritas penuh untuk memperbaiki keadaan dari layar (banyak pengguna tidak teknis).
  Berlaku untuk rancangan tahap 2 dan 4.

## 8. Tahap 1 — E1, E2, E12, E10

| # | Perbaikan |
|---|---|
| E1 | `createEventAction` menyimpan `requiresMembership` + `requiresRegistration` |
| E2 | Sertifikat: semua teks di-escape, JavaScript Chromium dimatikan, permintaan jaringan diblokir selain logo; sekalian L: pendaftaran harus milik event tersebut |
| E12 | QR di halaman agenda berisi `checkin_token`, HANYA bila pendaftaran tertaut ke `memberId`/`profileId` sesi (bukan sekadar email sama) |
| E10 | Tiap halaman admin event memeriksa `hasReadAccess(event)` sendiri |

### Hasil tahap 1 (server lokal, 2026-12-26) — SELESAI

- E1: `scripts/smoke-event-audit.ts` — event baru menyimpan kedua pengaman tiket (lulus).
- E2: sertifikat dibuat dengan nama berisi `<img>`, `<script>`, `<iframe>` ke alamat internal: 0 permintaan
  (kontrol tanpa pengaman: 3 permintaan). Pendaftaran milik event lain → 404.
- E12: email sama tapi bukan milik akun → tanpa QR; milik akun → QR berisi `checkin_token`. Pemindaian di layar check-in belum diuji.
- E10: admin tetap bisa membuka 6 halaman; peran tanpa izin event tidak melihat data.
- Belum diperiksa: apakah PDF surat (`api/letters/[id]/generate-pdf`) perlu pengaman jaringan yang sama (di luar modul Event).
