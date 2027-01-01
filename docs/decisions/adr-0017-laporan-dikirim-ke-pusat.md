# ADR-0017 — IKPM Pusat menerima salinan laporan tahunan yang dikirim tenant

Status: Accepted (2027-01-02)

## Konteks
PP IKPM perlu menerima laporan tahunan cabang dan forum. Sebelumnya dikunci: dashboard Pusat tidak membaca data tenant
lain (`arsitektur-backbone-ikpm.md`).

## Keputusan
Tenant cabang/forum menekan **Kirim ke PP** pada laporan yang sudah ditandatangani Ketua dan Sekretaris. Dokumen final
disalin ke `public.report_submissions` (satu per tenant per tahun; kirim ulang mengganti). Pusat hanya membaca salinan itu.
Prinsip isolasi tetap: Pusat tidak membaca `tenant_{slug}` lain.

## Alternatif ditolak
- Pusat membaca schema tiap tenant: membuka isolasi, draf ikut terlihat.
- Otomatis terkirim saat ditandatangani: tenant tidak memutuskan kapan dikirim.

## Konsekuensi
- Salinan beku: mencabut tanda tangan atau menghapus laporan di tenant tidak menarik kiriman. Tenant mengirim ulang
  sesudah ditandatangani lagi. QR pada salinan lama akan terbaca tidak berlaku bila tanda tangannya dicabut.
- Salinan memuat seluruh dokumen termasuk daftar surat, sehingga pengirim wajib punya akses semua surat.
- Migration 0141.
