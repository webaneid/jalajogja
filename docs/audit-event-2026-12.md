# Audit Modul Event (2026-12-26)

Metode: baca kode dan bandingkan dengan `docs/arsitektur-event.md`; audit keamanan oleh `security-auditor` (read-only).
Bagian §1–§7 adalah keadaan SAAT audit (sebelum diperbaiki); hasil perbaikan ada di §8–§12. Path relatif ke `apps/web/`.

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

## 6. Rencana perbaikan (disetujui)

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

## 9. Keputusan pemilik (2026-12-26, disetujui)

- K1: satu tiket per baris keranjang/transaksi (sampai fitur multi-peserta).
- K2: pendaftaran wajib nomor HP atau email.
- Super admin = `owner` tenant. Dari layar: setujui/konfirmasi manual, kembalikan pendaftaran gugur/batal, tambah peserta
  walau kuota penuh (dengan peringatan). Fitur layarnya dikerjakan di tahap 4; aturan kuota tahap 2 HANYA berlaku untuk
  jalur publik, tidak memblokir jalur admin.

## 10. Tahap 2 — E4, E5, E6, E9 + Low terkait

- Satu aturan penjualan tiket (`lib/event-ticket-rules.server.ts`) untuk daftar langsung, tambah ke keranjang, dan checkout:
  event `published`, tiket aktif, periode jual, kuota, kapasitas; lock baris event di dalam transaksi; checkout keranjang
  yang belum lunas ikut dihitung.
- Jumlah tiket dipaksa 1; tiket hanya masuk keranjang lewat form pendaftaran (ada data peserta).
- `requireApproval` berlaku di jalur keranjang (status `pending`, tanpa tautan daring).
- Daftar publik: pembatas laju, HP/email wajib, batas panjang, jawaban form disaring sesuai field event.
- Konfirmasi pembayaran: hanya status menunggu, dicek ulang di dalam lock.
- Low: email dibandingkan huruf kecil; aksi keranjang memeriksa pemilik; `generateRegistrationNumber` tidak diekspor;
  pengingat H-1 memakai tanggal zona tenant. (Check-in status `pending` → tahap 4, butuh tombol setujui di layar check-in.)

### Hasil tahap 2 (lokal, 2026-12-26) — SELESAI

- E4: aturan penjualan SATU fungsi `lib/event-ticket-rules.server.ts`; tiket hanya lewat form pendaftaran; jumlah 1.
  Uji: periode jual, event draf, kuota habis saat checkout, 3 pendaftar bersamaan pada kuota 1 (satu lolos).
- E5: tiket gratis + "perlu persetujuan" → menunggu di kedua jalur. Tiket berbayar: konfirmasi pembayaran = persetujuan.
- E6: pembatas laju 60/10 menit per IP, HP/email wajib, batas panjang, jawaban form disaring di server.
- E9: konfirmasi ganda → satu jurnal (jalur lama diuji; jalur invoice dijaga lock, belum diuji otomatis).
- Low selesai: email dedupe tanpa beda huruf, aksi keranjang cek pemilik, pengingat H-1 pakai zona tenant.
  Temuan Low "generateRegistrationNumber diekspor" sempat dicatat keliru — ternyata BENAR diekspor; dihapus di tahap 4.
- **E13 (High, ditemukan saat uji):** check-in manual, check-in QR, dan konfirmasi pembayaran alur lama SELALU gagal —
  `access.userId` (ID teks Better Auth) ditulis ke kolom UUID. Diganti `access.tenantUser.id`.
- Di luar modul Event: `toko/actions.ts` (konfirmasi pembayaran pesanan lama, ±baris 1213) memakai pola yang sama — belum diubah.
- Regresi: `apps/web/scripts/smoke-event-audit.ts`.

Batas yang diketahui: tagihan/pendaftaran belum dibayar ikut menahan kuota (tagihan keranjang sampai jatuh tempo 3 hari;
pendaftaran berbayar langsung sampai dibatalkan — E7, tahap 4). Tagihan yang dibayar setelah jatuh tempo bisa melampaui kuota.

## 11. Tahap 3 — E3, E11 (K3) + bug konfirmasi pembayaran Toko

- E3: satu aturan kepemilikan `lib/event-ownership.server.ts`: `memberId`/`profileId` sesi, atau email sesi **yang
  terverifikasi**. Email dari profil/kontak tidak dipakai (bisa diisi bebas). Dipakai halaman agenda dan akun/event
  (sekalian: pendaftaran akun publik kini tampil lewat `profileId`).
- E11: checkout menuliskan pemilik tiket yang TERBUKTI (sesi atau nomor lolos OTP) ke baris tagihan; pendaftaran
  memakai itu, bukan hasil pencocokan email/nomor mentah. Tagihan buatan admin tetap memakai anggota pilihan admin.
- Toko: `confirmOrderPaymentAction` memakai ID pengurus; sekalian diklaim atomik (begitu berfungsi, klik ganda akan
  membuat dua jurnal dan memotong stok dua kali).

### Hasil tahap 3 (lokal, 2026-12-26) — SELESAI

- E3: email belum terverifikasi tidak membuka pendaftaran (halaman agenda: tidak tampil "terdaftar"/QR); terverifikasi
  dan pemilik akun: tampil. `akun/event` menampilkan pendaftaran akun publik.
- E11: checkout tamu memakai email anggota → pendaftaran tidak atas nama anggota.
- Toko: konfirmasi pesanan lama berhasil; klik ganda → satu jurnal, stok turun sekali.
- Belum diubah: tagihan (bukan pendaftaran) tamu tetap tertaut ke anggota lewat email/nomor — perilaku modul Billing.
- Data lama: pendaftaran yang terlanjur atas nama anggota karena E11 tidak diubah otomatis.

## 12. Tahap 4 — E7, E8, K4 (disetujui), aksi pemilik, sisa Low

- Satu modul siklus `lib/event-registration-lifecycle.server.ts`: batalkan tagihan (+ voucher + pendaftaran terkait),
  buka kembali, dan gugurkan yang lewat jatuh tempo.
- Gugur: tagihan **hanya berisi tiket**, `pending/overdue`, belum ada uang/bukti, lewat jatuh tempo, **dibuat mulai
  2026-12-26** (tidak berlaku surut). Dijalankan saat halaman/aksi terkait dibuka + cron pengingat yang sudah ada
  (tanpa crontab baru). Pendaftaran tampil "Gugur" dan bisa dikembalikan.
- E7/E8: batal tagihan ↔ batal pendaftaran; konfirmasi pembayaran tidak menghidupkan pendaftaran yang batal.
- Pemilik (`owner`): kembalikan, konfirmasi tanpa bayar (tidak dicatat di keuangan), tambah peserta (peringatan bila penuh).
  Admin event lain: kembalikan/tambah hanya bila kuota masih ada; tiket berbayar tanpa bayar hanya pemilik.
- Low: check-in hanya untuk yang dikonfirmasi; nama file sertifikat acak.

### Hasil tahap 4 (lokal, 2026-12-26) — SELESAI
Smoke `scripts/smoke-event-audit.ts` LULUS, type-check 4/4, build bersih, cek halaman (sertifikat, QR, izin) tetap lulus.

### Audit keamanan independen atas seluruh perbaikan (2026-12-26)
Putaran 1: 0 Critical, 3 High, 5 Medium, 3 Low. Putaran 2 (verifikasi): 6 sisa. **Semua sudah diperbaiki**; perbaikan
putaran 2 diaudit ulang di putaran 3 (0 Critical, 0 High, 1 Medium, 4 Low + selisih dokumen).

Putaran 3, diperbaiki: jurnal konfirmasi dibaca/ditulis di transaksi yang sama (tidak minta koneksi kedua, jurnal
atomik); pesan aktifkan-kembali saat penuh; cron stok membatalkan lewat modul siklus (voucher + pendaftaran);
banner donasi tidak muncul bila sudah di keranjang; dokumen diluruskan. Popup donasi setelah daftar langsung memang
tidak terjangkau — dicatat di `arsitektur-event.md`, kodenya dibiarkan. Perbaikan putaran 3 diperiksa dengan
type-check, build, smoke, dan pemindaian blok transaksi; tidak diaudit ulang oleh auditor.
- Aktifkan kembali tagihan → peserta + voucher ikut hidup; kuota dicek.
- Gugur hanya untuk tagihan publik (`cart`/`event_registration`); tagihan buatan pengurus tidak. Bukti ditolak →
  jatuh tempo minimal +3 hari.
- Pool koneksi: di dalam transaksi tidak ada query lewat koneksi lain (checkout, unggah bukti, cicilan, konfirmasi).
  Uji 15 checkout bersamaan: selesai, tepat 5 tagihan untuk kuota 5.
- Menyetujui peserta berbayar yang belum lunas: hanya pemilik. Kunci sistem di `customFields` dari klien dibuang.
- Konfirmasi pembayaran ditolak hanya bila SEMUA peserta pada tagihan sudah batal. Bila sebagian batal (tagihan
  multi-event), pembayaran diterima penuh dan yang batal tetap batal — pengurus yang memutuskan pengembalian uang.
- Tiket ganda di keranjang ditolak; batal dua kali ditolak; Toko hanya mengonfirmasi pembayaran yang menunggu.

### Belum diuji
Scan QR dengan kamera · di VPS: migration 0031/0063, cron
`event-reminder`, pembatas laju Nginx, Playwright.

Sudah diklik di browser lokal (2026-12-26): Tambah Peserta, peringatan penuh, batal, Kembalikan, Terima tanpa bayar,
halaman check-in. Belum: cicilan/COD dan cron stok setelah perubahan putaran 3.

Audit akhir atas perubahan putaran 3: aman, tanpa temuan pemblokir. Satu Low (banner dua kampanye) diperbaiki.
Di luar modul ini, belum diperbaiki: konfirmasi COD oleh mitra (`akun/mitra/pesanan/actions.ts`) masih meminta
koneksi kedua di dalam transaksi (COD tidak dipakai).

