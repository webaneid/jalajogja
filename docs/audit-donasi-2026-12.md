# Audit Modul Donasi / Infaq (2026-12-26)

Metode: baca kode, dibandingkan dengan `arsitektur-donasi.md` dan `arsitektur-donasi-alur.md`; audit keamanan oleh
`security-auditor` (read-only). **Belum ada yang diuji di runtime, belum ada kode yang diubah.** Path relatif `apps/web/`.

Singkatan: CART `(public)/[tenant]/cart/actions.ts` · DON `(dashboard)/app/[tenant]/donasi/actions.ts` ·
BILL/FIN = actions Billing/Keuangan.

## 1. Temuan High

| # | Temuan | Lokasi |
|---|---|---|
| D1 | Item donasi tidak divalidasi server: nominal, nama, `itemId` diterima dari klien. Campaign draft/ditutup/lewat tanggal tetap bisa didonasi; qurban sapi bisa dipesan Rp1.000 (harga hewan hanya dihitung di browser) | CART `addToCartAction`, `checkoutAction` |
| D2 | Donasi Rp 0 langsung `paid` tanpa verifikasi; nama bebas tampil di daftar donatur publik, notifikasi terkirim ke nomor/email pilihan pengirim | CART |
| D3 | Akibat D2: syarat iuran forum bisa dilewati (aktivasi tidak memeriksa nominal) | `lib/forum-activation.server.ts` |
| D4 | Keranjang menggabungkan donasi ke campaign sama jadi `quantity`+1: nominal baru, hewan lain, atas nama, dan pilihan "Anonim" dibuang (100rb + 10rb ditagih 200rb) | CART:412-437 |
| D5 | Stok qurban tidak pernah berkurang, peserta/grup sapi tidak pernah dicatat (tidak ada kode penulisnya) | seluruh `app/` |
| D6 | Konfirmasi donasi manual lama: tanpa lock/transaksi (jurnal & terkumpul bisa dobel), status `cancelled` bisa dikonfirmasi, transfer/QRIS masuk akun Kas | DON `confirmDonationAction` |
| D7 | Jalur donasi manual lama bisa dijurnal dua kali (Billing + Donasi), batal tidak membatalkan tagihan; donasi lewat Keuangan tidak menambah terkumpul | DON, FIN, BILL |

## 2. Temuan Medium

| # | Temuan |
|---|---|
| D8 | `unitPrice` NaN diterima (dampak ke DB: dugaan) |
| D9 | Unggah bukti & keranjang tanpa pembatas laju; nama/pesan bebas bisa dikirim lewat WA/email tenant |
| D10 | Halaman admin donasi hanya dijaga izin di `layout.tsx` (pola E10 di Event) |
| D11 | Campaign yang sudah punya donasi lewat keranjang tetap bisa dihapus (hanya tabel lama yang dihitung) |
| D12 | Donatur tamu dengan nomor terdaftar buntu: checkout minta OTP, popup tidak punya kolomnya |
| D13 | Penyaluran dana donasi tidak bisa dicatat: form pengeluaran tak punya pilihan itu; "Disalurkan" selalu kosong, Dana Titipan tak pernah berkurang |
| D14 | "Sembunyikan jumlah terkumpul" hanya berlaku di halaman detail; kartu arsip & landing tetap menampilkan |
| D15 | "Nominal Tetap" campaign disimpan tetapi **tidak dipakai** halaman publik: donatur bebas memilih nominal |

## 3. Temuan Low

Hewan qurban disimpan hapus-lalu-isi tanpa transaksi (ID berganti tiap simpan) · `proofUrl` tanpa validasi ·
input donasi admin multi-insert tanpa transaksi · email mentah bisa menautkan invoice ke anggota lain (backlog lama) ·
banner donasi tanpa opsi anonim · voucher bertarget hewan qurban tidak pernah cocok (keranjang memakai ID campaign).

## 4. Yang sudah baik

Aksi admin memakai `getTenantAccess` + helper izin; tidak ada akses lintas tenant; konfirmasi lewat invoice memakai
lock dan `collected_amount` naik atomik ke Dana Titipan; deskripsi campaign disaring; query publik hanya campaign aktif.

## 5. Selisih dokumen dan kode

| Dokumen mengatakan | Kenyataan |
|---|---|
| Qurban: `itemId` = hewan, slot diisi saat konfirmasi, daftar peserta, `createQurbanOrderAction` (§11b, §15, §16 bertanda ✅) | `itemId` = campaign; tidak ada slot/peserta/aksi itu (D5) |
| §15d biaya sembelih → Pendapatan Jasa, harga hewan → Dana Titipan | Seluruhnya Dana Titipan |
| §14f nominal terkunci bila `default_amount` diisi | Tidak diterapkan (D15) |
| §13a penyaluran dicatat lewat Pengeluaran `donation_payout` | Pilihan itu tidak ada di form (D13) |
| `CLAUDE.md`: tabel `donations` hanya data lama | Input manual admin masih menulisnya (§13a menyebut jalur ini aktif) |
| §4 route `(dashboard)/[tenant]`, publik `donasi/[slug]` "belum diimplementasi"; tanpa `pengaturan` | `(dashboard)/app/[tenant]`, publik `/campaign/[slug]` sudah ada |
| Alur: nomor HP opsional | Checkout ekspres mewajibkan nomor HP (D12) |

## 6. Rencana perbaikan (menunggu persetujuan)

| Tahap | Isi |
|---|---|
| 1 | D1, D2, D3, D4, D8, D15: satu fungsi validasi donasi untuk keranjang dan checkout |
| 2 | D6, D7: satu jalur pencatatan donasi manual |
| 3 | D5 + qurban (stok, peserta, biaya sembelih), Low terkait |
| 4 | D9–D14, sisa Low, luruskan dokumen |

Keputusan pemilik:
- **K1** qurban dipakai? Bangun stok + peserta, atau sembunyikan dulu. Saran: bangun.
- **K2** nominal donasi minimum. Saran: Rp 10.000.
- **K3** input donasi manual admin dipindah ke jalur tagihan (data lama tetap terbaca). Saran: ya.
- **K4** biaya sembelih dipisah sebagai pendapatan organisasi? Saran: ya, sesuai dokumen.
- **K5** buat pencatatan penyaluran dana donasi? Saran: ya.

Cek data produksi (SELECT saja) sebelum tahap 1: invoice donasi Rp 0, qurban bernominal janggal, jurnal donasi ganda.

## 7. Keputusan pemilik (2026-12-26)

- K1: qurban dipakai, tetapi stok/peserta (D5) dikerjakan di **sesi pengembangan donasi** tersendiri.
- K2: donasi minimum **Rp 10.000**. K3: ya. K4: biaya sembelih **harus dipisah**. K5: boleh, sesi tersendiri (D13).

## 8. Tahap 1 — D1, D2, D3, D4, D8, D15

- Satu aturan di `lib/donation-item.server.ts`, dipakai `addToCartAction` dan `checkoutAction`: campaign ada, `active`,
  dalam rentang tanggal; nominal angka bulat-wajar ≥ Rp 10.000; "Nominal Tetap" dikunci bila diisi; nama dari database.
- Qurban: harga dihitung server (harga hewan ÷ patungan + biaya sembelih); klien hanya memilih hewan.
- Donasi selalu baris baru di keranjang (tidak digabung), jumlahnya 1.
- Keranjang publik hanya menerima produk dan donasi ("custom" hanya jalur admin).
- Syarat iuran forum tidak terpenuhi oleh item Rp 0.
- Form donasi (halaman campaign, banner keranjang/agenda, gabung forum) mengikuti nominal tetap dan minimum, serta
  menampilkan pesan bila ditolak. Banner tidak menawarkan campaign qurban.

**Status tahap 1 (2026-12-26): selesai kode, belum di-push/deploy.** Type-check, build, `scripts/smoke-donation-audit.ts`
(25 uji) lulus; browser: pesan minimum, tambah donasi, keranjang. Audit keamanan: 0 Critical/High/Medium, 3 Low.
Belum diuji di browser: banner keranjang/agenda, popup setelah daftar event, widget gabung forum, qurban.

- Voucher donasi 100% tetap memenuhi syarat iuran forum (dianggap pembebasan yang sengaja diberikan pengurus).
- Qurban tidak bisa dipilih sebagai syarat iuran forum.
- Sebelum deploy, cek per tenant (SELECT): campaign dengan `default_amount < 10000` (donasinya akan ditolak sampai
  nominalnya diubah); invoice donasi lunas di bawah Rp 10.000.

## 9. Sisa pekerjaan (disetujui 2026-12-26: publik, admin, dan laporan keuangan; push bila sudah matang)

- **Donasi manual admin (K3, D7):** menu Donasi dan Keuangan → Pemasukan membuat **tagihan** (`source_type='manual'`,
  item donasi ber-`itemId` campaign) + pembayaran `submitted`; konfirmasi lewat inti verifikasi yang sama dengan donasi
  publik (jurnal Dana Titipan, terkumpul, daftar donatur). Tabel `donations` tidak ditulis lagi.
- **Data lama (D6):** konfirmasi/batal donasi lama jadi atomik (lock), akun sesuai metode, tanggal zona tenant, tagihan
  ikut batal; tagihan lama tidak bisa dikonfirmasi dari Billing (mencegah jurnal dobel).
- **Biaya sembelih (K4):** saat checkout dan input manual jadi baris tagihan terpisah (`custom`) → pendapatan, bukan
  Dana Titipan, tidak ikut terkumpul.
- **Penyaluran (K5/D13):** pengeluaran jenis "Penyaluran Donasi" per campaign → debit Dana Titipan.
- D9–D12, D14, temuan Low. **Tetap ditunda:** stok & peserta qurban (D5), sesi pengembangan qurban.

**Status sisa pekerjaan (2026-12-26): selesai kode.** Tanpa migration.

- Donasi manual, data lama, biaya sembelih, penyaluran: sesuai rencana di atas.
- D9: pembatas laju per IP untuk tambah keranjang (120/10 mnt) dan unggah bukti (30/10 mnt), bukti wajib URL http(s),
  nama pemesan maksimal 100 karakter.
- D10: semua halaman admin donasi punya penjaga izin sendiri. D11: campaign berdonasi tidak bisa dihapus.
- D12: popup ekspres mengarah ke keranjang bila perlu OTP atau nomor HP belum ada.
- D14: "Tampilkan jumlah terkumpul" mati → angka dan progres tidak dikirim ke arsip, landing, "campaign lainnya",
  dan nominal per donatur.
- Low: opsi anonim di banner donasi; voucher bertarget hewan qurban kini cocok; label "Penyaluran Donasi";
  tanggal bawaan form jurnal dan laporan memakai zona waktu tenant.
- Uji: type-check, build, `smoke-donation-audit.ts`, `smoke-donation-admin.ts` (jurnal, saldo, konfirmasi ganda,
  laporan), browser lokal (input admin → konfirmasi, penyaluran sampai dibayar, neraca saldo, donasi publik sampai tagihan).
- Belum diuji di browser: banner keranjang/agenda, popup setelah daftar event, widget gabung forum, form qurban,
  pengalihan D12 untuk tamu.

## 10. Audit keamanan akhir (2026-12-26)

`security-auditor`: 0 Critical, 0 High, 1 Medium, 7 Low — **semua diperbaiki** (uji ulang lulus; tidak diaudit ulang):
donasi lama yang tagihannya sudah lunas/batal tidak bisa dikonfirmasi atau dibatalkan lagi; preview voucher qurban;
nominal bukti harus sama dengan tagihan untuk konfirmasi dari menu Donasi; menu Donasi hanya menyentuh tagihan donasi
(+ biaya sembelih); penjaga izin `pemasukan/[id]`; penyaluran tidak boleh melebihi dana campaign; tolak/batal tidak bisa
menimpa status yang sudah diproses; pesan penolakan tagihan lama kini tampil.

Terbuka: total di bagian hero masih menjumlahkan semua campaign, termasuk yang jumlahnya disembunyikan (angka gabungan).

Sebelum/sesudah deploy (VPS): `MINIO_PUBLIC_URL` harus berawalan `http(s)://` (bukti bayar publik kini divalidasi).
