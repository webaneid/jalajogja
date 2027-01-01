# Rencana: Dashboard IKPM Pusat untuk PP IKPM Gontor

Tanggal: 2027-01-02. Status: **rencana, belum ada kode**.

## 1. Tujuan
PP IKPM melihat data yang mereka butuhkan langsung di Jalakarta, sehingga Forbis, Forcreator, cabang, dan lainnya tidak
mengirim database dan laporan satu per satu. Jalakarta menjadi muara data organisasi.

## 2. Yang sudah ada
- Tenant `pusat` (hanya satu); semua anggota otomatis tercatat di sana (`arsitektur-backbone-ikpm.md`).
- Menu khusus "Ringkasan Tenant" (jumlah dan statistik anggota per tenant).
- Impor anggota Excel: templat sudah memuat NIK, stambuk, HP, email, PC IKPM; data terisi tidak ditimpa.
- Laporan Tahunan dengan versi final bertanda tangan (salinan beku).

## 3. Yang dibangun (tahap pertama)
| # | Fitur | Isi |
|---|---|---|
| 1 | Anggota lintas tenant | Lihat semua, saring per cabang/forum/marhalah, ekspor (tercatat) |
| 2 | Hanya lihat | Anggota milik tenant lain tidak bisa diubah, dihapus, atau diatur loginnya lewat Pusat |
| 3 | Impor PP | Masuk ke data bersama, terbagi ke cabang menurut kolom PC IKPM; pencocokan § 4 |
| 4 | Laporan diterima | Tenant menekan **Kirim ke PP** pada versi final; Pusat melihat yang sudah dan belum per tahun |

PP tidak melihat keuangan harian, surat, transaksi, atau draf laporan. Fitur lain belum dibahas.

Catatan butir 2: saat ini tidak ada aturan khusus untuk Pusat di menu Anggota, sehingga pengurus Pusat yang berhak
mengelola anggota kemungkinan bisa mengubah data siapa pun. Perlu diperiksa dan ditutup sebelum akun diberikan.

Butir 4 mengubah prinsip "Pusat tidak membaca data tenant lain": perlu ADR baru. Bentuknya kiriman dari tenant
(salinan), bukan Pusat membaca schema tenant.

## 4. Pencocokan berlapis saat impor (usul user)
Penanda: **nomor HP, email, nomor induk (stambuk), NIK**. Sekarang kode baru memakai HP, WhatsApp, dan email.

| Hasil | Tindakan |
|---|---|
| Salah satu penanda sama **dan** nama sama persis | Dianggap orang yang sama: data **ditimpa** |
| Salah satu penanda sama, nama berbeda | Ditahan untuk diperiksa |
| Penanda menunjuk lebih dari satu orang | Ditahan untuk diperiksa |
| Tidak ada penanda sama, nama dan tahun alumni sama | Ditahan untuk diperiksa (usul) |
| Tidak ada yang sama | Anggota baru |

"Nama sama persis" dibandingkan tanpa membedakan huruf besar-kecil dan spasi ganda; gelar atau singkatan dianggap berbeda.

Pagar untuk **timpa** (usul, menunggu persetujuan user):
- Sel kosong di berkas tidak pernah menghapus isian.
- Anggota yang sudah punya akun: data sensitif dan kontak tetap butuh persetujuan anggota (ADR-0007, sudah berlaku).
- Nilai lama yang ditimpa dicatat, supaya bisa dikembalikan. Tanpa ini data yang tertimpa hilang permanen.
- Pratinjau menampilkan nilai lama dan baru sebelum dijalankan.

## 5. Legalitas (bukan nasihat hukum, perlu ditelaah)
Bingkainya **memberi akses**, bukan menyerahkan data. Webane penyedia dan pengelola sistem; organisasi penanggung jawab
data anggotanya; PP penerima akses.
- Surat permintaan/penunjukan dari PP.
- Perjanjian Webane–PP: data yang terlihat, pemegang akun, tujuan, larangan komersial, pengakhiran, akses teknis Webane.
- Pemberitahuan ke anggota dan tenant; Kebijakan Privasi diperbarui (UU 27/2022).
- Berita acara serah terima **akun**.
- PP menyatakan kiriman laporan lewat dashboard resmi (pedoman menyebut email).

Omzet usaha sudah diterima PP tiap tahun lewat database forum (keterangan user).

## 6. Terbuka
1. Persetujuan pagar "timpa" di § 4.
2. Pemegang akun Pusat, dan siapa di PP yang boleh mengekspor.
3. Anggota hasil impor PP yang belum pernah mendaftar: diberi tahu bagaimana.
4. Laporan 2026 berbatas 20 Januari 2027: apakah butir 4 didahulukan.
