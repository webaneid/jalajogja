# Menu Navigasi dengan Submenu

> Status: **selesai kode + diuji di browser lokal** (2027-01-01), belum push/deploy. Keputusan user: dua tingkat submenu; induk boleh tanpa tautan. Permintaan user: semua menu publik mendukung dropdown/submenu; di
> Pengaturan → Website menu disusun seperti WordPress (seret untuk mengurutkan, geser untuk menjadikan submenu).
> Lingkup: menu saja (bukan section landing page atau widget sidebar). Tanpa migration.

## 1. Keadaan sekarang

- Satu menu, daftar datar, di setting `nav_menu` (grup `website`): `{ id, label, href, external, order }`.
- Dimuat sekali di `(public)/[tenant]/layout.tsx`, dipakai header dan footer.
- Ditulis ulang di 4 header (desktop + HP), 4 footer, dan menu bawah HP (`BottomNav` di `flex-header.tsx`).
- Penyusun di `website-settings-client.tsx`: urut vertikal dengan `@dnd-kit`, tanpa tingkatan.
- `saveWebsiteSettingsAction` menyimpan kiriman browser **tanpa validasi**.
- `[...slug]/page.tsx` memuat menu tetapi tidak memakainya; `layout.tsx` menduplikasi `getPublicNavMenu`.

## 2. Data

Tetap daftar datar, tambah `parentId?: string`:

```json
[
  { "id": "a", "label": "Tentang Kami", "href": "/forbis/tentang", "order": 0 },
  { "id": "b", "label": "Susunan Pengurus", "href": "/forbis/susunan-pengurus", "order": 1, "parentId": "a" }
]
```

Alasan (bukan `children` bersarang): menu lama langsung sah tanpa dipindahkan, dan bila kode dikembalikan ke versi lama,
menu tetap tampil (datar). Pohon disusun saat dibaca.

**Kedalaman:** dua tingkat submenu (`NAV_MAX_DEPTH = 2`: menu → submenu → sub-submenu). Di dropdown, tingkat ketiga
tampil menjorok di dalam panel yang sama (bukan panel melayang ke samping), supaya aman di tepi layar dan layar sentuh.

### Aturan (ditegakkan server saat simpan, `sanitizeNavMenu`)
- Maks. 50 item; label wajib, maks. 60 karakter.
- `href`: diawali `/` atau `#`, atau `http(s):`, `mailto:`, `tel:`. Skema lain (`javascript:`, `data:`) dan `//host` ditolak.
- Item yang punya submenu boleh tanpa tautan (hanya pembuka). Item tanpa submenu wajib bertautan.
- `parentId` harus menunjuk item yang ada di atasnya; kedalaman tidak melebihi batas.
- Yang tidak lolos ditolak dengan pesan yang menyebut itemnya, bukan dibuang diam-diam.

## 3. Penyusun menu (dashboard)

- Daftar dengan pegangan seret. Geser ke **kanan** = jadi submenu item di atasnya; ke **kiri** = naik lagi. Garis bayangan
  menunjukkan posisi jatuh sebelum dilepas (pola "sortable tree" `@dnd-kit`, tanpa paket baru).
- Menyeret induk membawa seluruh anaknya. Induk yang punya anak tidak bisa dijadikan anak.
- Item tampil ringkas (nama + tujuan); klik untuk membuka isian (label, tautan, tab baru). Menu panjang tetap terbaca.
- Tombol **Jadikan submenu / Keluarkan / Naik / Turun** di tiap item: untuk HP dan keyboard, karena menyeret ke samping
  sulit di layar sentuh.
- Menghapus induk: anaknya naik ke tingkat atas (seperti WordPress), tidak ikut terhapus.
- Simpan memakai tombol yang sudah ada.

## 4. Tampilan publik

Satu folder `components/website/public/nav/`, dipakai semua desain. Tiap header tetap memberi gayanya sendiri lewat
`className`, sehingga tampilan sekarang tidak berubah untuk menu tanpa submenu.

| Komponen | Perilaku |
|---|---|
| `DesktopNavMenu` | Induk bertautan tetap bisa diklik; panah membuka dropdown. Terbuka saat kursor di atasnya, klik, atau keyboard; tutup dengan Esc / klik luar. Dekat tepi kanan membuka ke kiri |
| `MobileNavMenu` | Akordeon: nama membuka halaman, panah membuka anaknya |
| `FooterNavList` | Anak tampil di bawah induknya, menjorok. Footer dua kolom membagi per kelompok (anak tidak terpisah dari induk) |
| `BottomNav` (HP, desain flex) | Bar berisi item tingkat atas saja; item ber-anak membuka lembar berisi induk + anak; "Lainnya" memakai akordeon |

| Desain | Yang diubah |
|---|---|
| Header classic, pill, news | menu desktop + menu HP |
| Header flex | baris menu desktop + `BottomNav` |
| Footer light, dark, modern, forcreator | daftar tautan |

Pemuatan tetap **sekali** di layout (awalan domain sendiri dipotong `stripTenantPrefix`). Pemuatan tak terpakai di
`[...slug]/page.tsx` dan helper `get-public-nav-menu.ts` (tak ada pemakai lagi) dihapus.

## 5. Tahapan

| Tahap | Isi | Bukti selesai |
|---|---|---|
| 1 | `lib/nav-menu.ts`: `parentId`, penyusun pohon, `sanitizeNavMenu` dipakai aksi simpan | skrip uji: menu lama, tautan berbahaya, induk palsu |
| 2 | Penyusun menu di dashboard | uji di browser: seret, geser, tombol, simpan, muat ulang |
| 3 | Komponen bersama + 4 header | tiap desain di layar lebar dan HP, dengan dan tanpa submenu |
| 4 | 4 footer + `BottomNav` | idem |
| 5 | Type check, build, audit keamanan, dokumen | — |

## 6. Di luar cakupan

Lebih dari satu menu (menu footer terpisah), panel "centang halaman untuk ditambahkan", mega-menu, ikon pilihan per item.

## 7. Risiko

- Menyentuh semua header dan footer sekaligus: diuji per desain; menu tanpa submenu harus tampak sama seperti sekarang.
- Aturan tautan baru bisa menolak item lama yang ditulis tidak lazim (mis. `www.contoh.com` tanpa `https://`). Saat dibaca
  item lama tetap tampil; saat disimpan admin diminta membetulkannya. Alamat tanpa skema otomatis diberi `https://`.

## 8. Hasil & catatan

- Uji: `apps/web/scripts/smoke-nav-menu.ts` (26 kasus); browser 4 header (lebar + HP) + 4 footer; penyusun (seret, tombol,
  simpan, penolakan). Belum diuji: layar sentuh asli dan domain sendiri.
- Jebakan seret: sasaran jatuh dihitung dari posisi naik-turun saja (`closestRow`), dan jorokan baris memakai `padding`,
  bukan `margin` — margin membuat dnd-kit mengurangi jarak geser.
- Audit: aksi simpan memakai `getTenantAccess` + `canEdit("website")` + `sanitizeNavMenu`; tautan berbahaya pada data lama
  dimatikan saat dibaca; tidak ada HTML mentah.
