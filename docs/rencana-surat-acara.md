# Surat acara: variabel isian + daftar penerima

Permintaan 2026-12-27: undangan acara (mis. Pelantikan) diisi sekali, dipakai untuk banyak penerima sampai acara selesai.

## Rancangan (tanpa tabel/migration baru)
- **Acara = satu surat induk.** Penerima = salinan surat (`bulk_parent_id`, sudah ada).
- **Variabel buatan sendiri** `{{acara}}`, `{{tanggal}}`, … (nama tanpa titik). Form surat menampilkan satu isian per
  variabel; nilainya di `letters.merge_fields` dengan awalan `var.`.
  - Nama mengandung `tanggal`/`tgl` → pemilih tanggal, dicetak "19 Desember 2026".
  - `{{hari}}` dihitung dari tanggal pertama bila tidak diisi.
  - Belum diisi → `{{…}}` tetap tampak.
- **Penerima** bisa ditambah kapan saja; yang sudah punya salinan dilewati. Dikurangi = hapus salinan draf.
- **Induk diubah** → salinan yang masih draf dan belum ditandatangani ikut diperbarui. Terkirim/ditandatangani tetap.
- Nomor salinan dipilih tiap menambah penerima: **sama** (nomor induk) atau **baru** (urutan surat berikutnya).
  Migration **0118 wajib sebelum kode** di VPS (salinan dikeluarkan dari aturan nomor unik).

## Belum (menunggu evaluasi user)
Ambil data dari modul Event; nilai variabel tampil langsung di kertas (sekarang di halaman detail/PDF); variabel di perihal.

## Temuan saat uji (2026-12-27)
Salinan per penerima TIDAK membawa slot/tanda tangan induk (perilaku kirim massal lama) — PDF salinan tanpa tanda
tangan. Menunggu keputusan user.

## Tanda tangan sekali untuk semua salinan — 2026-12-27 (keputusan user)
`signatureSourceId()` (`lib/letter-content.server.ts`): salinan memakai tanda tangan induk selama isinya sama dan tak
punya tanda tangan sendiri; salinan itu ikut terkunci (boleh dihapus). QR salinan = hash induk + `?s={idSalinan}` supaya
halaman verifikasi menampilkan nomor salinan. Temuan "salinan tanpa tanda tangan" di atas selesai.
