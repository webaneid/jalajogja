# Rencana: Pengumuman + lonceng notifikasi

Status: **tahap 1–3 selesai kode** (2026-12-25), dicoba di lokal. Migration **0111 wajib sebelum build**. Belum dikonfirmasi di produksi.
Dikerjakan **sebelum** Program Sinergi (`rencana-program-sinergi.md`), yang memakai mesin ini.

## 1. Tujuan
Tenant mengumumkan sesuatu ke publik atau anggotanya, sampai ke orang lewat lonceng dan (bila urgent) popup.
Modul admin sendiri, **formulirnya sama persis dengan Post** (judul, editor, foto, draf/terbit) — komponen
yang sama dipakai, bukan salinan.

## 2. Pilihan tambahan
| Pilihan | Nilai | Akibat |
|---|---|---|
| Sasaran | Publik | siapa saja yang membuka web tenant |
| | Khusus anggota | anggota aktif tenant itu (forum: disetujui), setelah login |
| Urgensi | Biasa | menu Pengumuman + lonceng |
| | Urgent | sama + popup |
| Berlaku sampai | tanggal (boleh kosong) | lewat tanggal: hilang dari lonceng dan popup; arsipnya tetap di admin |

## 3. Tampil
- **Lonceng** di bagian atas web (desktop dan HP) dan di akun anggota, dengan angka belum dibaca.
  Pengunjung tanpa login juga punya lonceng, hanya berisi pengumuman publik.
- **Popup urgent:** publik saat membuka web, anggota saat login. Muncul **sampai dibaca atau ditutup**, sesudah
  itu tidak muncul lagi (tetap ada di lonceng sampai batas berlaku). Bila lebih dari satu, satu popup berisi daftar.
- Halaman `/{slug}/pengumuman` (daftar) dan `/{slug}/pengumuman/{slug}` (baca).
- Status baca: anggota disimpan di database (sama di semua perangkat); pengunjung di peramban.

## 4. Siapa membuat
| Peran | Boleh |
|---|---|
| Owner, ketua, sekretaris | semua, termasuk **Urgent** |
| Bendahara, divisi (izin modul `pengumuman` = milik sendiri) | buat, ubah, hapus miliknya; langsung terbit; **Biasa saja** |
| Peran kustom | mengikuti level modul `pengumuman`; Urgent tetap hanya tiga peran di atas |

Nama divisi pembuat tampil di pengumuman bila pembuatnya pengurus sebuah divisi.

## 5. Mesin untuk modul lain
Satu fungsi server membuat/memperbarui pengumuman otomatis (sumber + id sumber, judul, ringkasan, tautan,
sasaran, urgensi, batas). Contoh: Program Sinergi terbit → "Program baru" di lonceng anggota. Tidak perlu
dibuat manual di modul Pengumuman; menarik program ikut menarik pengumumannya.

## 6. Data (butuh migration untuk semua tenant)
Tabel tenant `announcements` (pola Post + sasaran, urgensi, berlaku sampai, sumber) dan `announcement_reads`
(pengumuman, akun). Tenant baru lewat `create-tenant-schema`.

## 7. Keamanan yang wajib diuji
- Isi "khusus anggota" disaring di server: tidak boleh sampai ke pengunjung, anggota tenant lain, sitemap,
  pencarian, atau pratinjau saat dibagikan.
- Pembuat "milik sendiri" tidak bisa mengubah milik orang lain atau membuat Urgent (diperiksa di server).
- Isi editor dirender lewat renderer yang sama dengan Post.
- Slug `pengumuman` didaftarkan sebagai slug terlarang untuk halaman/post.
- Catatan: foto di Media Library punya alamat publik, juga untuk pengumuman khusus anggota.

## 8. Tahapan
1. Modul admin + izin + lonceng + halaman daftar/baca.
2. Popup urgent.
3. Fungsi otomatis untuk modul lain (dipakai pertama oleh Program Sinergi).

Tidak termasuk: email, WhatsApp, push ke HP, komentar, persetujuan sebelum terbit.

## 9. Hasil pembuatan (2026-12-25)
- Formulir = `PostForm` yang sama (prop `announcement`). Aturan izin: `lib/announcement-rules.ts`. Pembacaan
  publik: `lib/announcements.server.ts` (satu-satunya tempat menyaring sasaran). Lonceng/popup:
  `components/announcements/announcement-center.tsx`.
- Peran kustom/divisi lama belum punya izin modul ini — admin memberi "Sendiri" di Pengaturan → Peran.
- Khusus anggota: alamat dibuat acak (`a-…`). Sematan bergaya (style/class) dibuang saat tampil.
- Audit: 0 Critical/High. Medium (sematan) dan 2 Low diperbaiki. Diterima: izin tulis pengumuman ikut memberi
  hak unggah/ubah Media Library, sama seperti modul lain.
- Uji: `scripts/smoke-announcements.ts` (terbukti gagal bila penyaringan/aturan urgent dirusak). Peramban lokal:
  buat, terbit, popup, lonceng, baca, ubah ke khusus anggota, hapus. **Belum diuji:** lonceng di HP, unggah foto,
  akun bendahara/divisi sungguhan, popup setelah login.
