# Rencana — MoU dan Surat Permohonan Kesediaan (2026-12-27, BELUM dikerjakan)

## Permintaan user
1. **MoU**: ditandatangani dua belah pihak. Pihak 1 & Pihak 2 dipilih dari pengurus, anggota aktif, atau kontak;
   variabelnya konsisten dan terlihat jelas siapa pihak 1/2. Butuh NIK; alamat dll. sudah ada. Penomoran sudah pas
   (Layout 3, terpusat).
2. **Permohonan kesediaan**: surat ditandatangani pengurus sekali (ketua+sekretaris / sekretaris); lampiran **form
   kesediaan** digandakan per penerima dan diisi + ditandatangani **online** oleh anggota/kontak.

## Usulan
**Kesediaan** (memakai salinan per penerima yang sudah ada):
- Surat induk + lembar lampiran "Form kesediaan" (teks pernyataan, isian Nama, Alumni, HP, Alamat).
- Tiap penerima mendapat tautan pribadi (token, kedaluwarsa) → baca surat, periksa/isi data, pilih
  Bersedia / Tidak bersedia, tanda tangan.
- Jawaban disimpan per salinan (teks yang disetujui ikut dibekukan) + QR verifikasi; PDF salinan memuat lampiran terisi.
- Pengurus melihat rekap: belum menjawab / bersedia / tidak.

**MoU**:
- Panel "Para Pihak" di form surat → `{{pihak1.nama}}`, `.jabatan`, `.instansi`, `.nik`, `.alamat` (sama untuk pihak2).
- Tanda tangan dua kolom berlabel PIHAK PERTAMA / PIHAK KEDUA; pihak luar tanda tangan lewat tautan.
- NIK: `letter_contacts` belum punya kolom NIK; NIK anggota terenkripsi. NIK hanya di dokumen, tidak di halaman
  verifikasi publik.

## Keputusan yang ditunggu
1. Cara tanda tangan orang luar: coretan jari/mouse, atau klik setuju + kode OTP (WA/email)?
2. Kesediaan: boleh "Tidak bersedia"?
3. MoU: Pihak 1 selalu organisasi sendiri?
4. Urutan: kesediaan dulu (usulan), lalu MoU.

## Status 2026-12-27 — Kesediaan SELESAI KODE (belum deploy); MoU + tabel susunan belum
- Keputusan: OTP (WA lalu email) + coretan tanda tangan; boleh "Tidak bersedia"; tautan hanya bisa dibuat setelah surat
  induk ditandatangani; jawaban mengunci salinan (tidak bisa diubah/dihapus).
- Migration `0119_surat_kesediaan.sql` wajib sebelum kode.
- Halaman: `/{slug}/kesediaan/{token}`; admin `letters/keluar/[id]/kesediaan`.
- Tabel susunan: ID diambil dari `tenant_memberships.membership_number`, cadangan `members.member_number`.
- Kirim tautan: per penerima saja (WA sendiri atau WA organisasi, maks. 10 per 10 menit). Tidak ada kirim massal (keputusan user).
