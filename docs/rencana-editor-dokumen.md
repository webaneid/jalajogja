# Rencana — Editor Dokumen Berhalaman (dipakai surat, laporan, dll)

## Tujuan (permintaan user 2026-12-27)
Menulis surat seperti di Google Docs: ukuran kertas dan batas halaman terlihat, hasil tempel dari Word rapi, PDF sama dengan
layar. Komponen umum, bukan khusus surat.

## Keputusan
Jalan A: Tiptap + `tiptap-pagination-plus` (MIT). Ditolak: Tiptap Pages (berbayar), ONLYOFFICE/Collabora (berat, format
`.docx`), Google Docs (data di luar sistem). Format simpan tetap JSON Tiptap — tanpa migration.

## Tahap 0 — uji coba (sekarang)
Halaman `/app/{slug}/editor-test/halaman`, tidak menyentuh form surat.
Komponen `components/document/document-editor.tsx`; gaya isi satu sumber `lib/document-style.ts` (editor = PDF);
pembersih tempelan Word `lib/paste-word.ts`.

**Kriteria lulus:** (1) jumlah halaman dan baris pemisah halaman sama antara layar dan PDF; (2) daftar bernomor/berpoin dari
Word tetap daftar; (3) tabel yang melewati batas halaman tidak rusak; (4) kop, A4, F4 benar.

## Tahap 1 (bila lulus, dirancang setelahnya)
Ganti editor di form surat; identitas, tujuan, dan blok tanda tangan tampil di halaman; penggaris/margin, ukuran huruf,
spasi, ganti halaman manual.

## Risiko
Paket dipelihara satu orang (versi 3.1.0, April 2026); tabel butuh ekstensi tabel miliknya; Word tidak akan 100% sama.

## Hasil Tahap 0 (2026-12-27): LULUS dengan satu catatan
- Teks: A4, F4, A4 berkop — jumlah halaman dan awal tiap halaman **sama persis** layar vs PDF (teks buatan, Chromium).
- Daftar bergaya Word (MsoListParagraph) menjadi daftar bernomor/berpoin (diuji dengan HTML tiruan, **belum** berkas Word asli).
- Tabel (`tiptap-table-plus`) terpotong antar baris, jumlah halaman sama, tetapi **selisih satu baris** dari PDF.
- Perbaikan yang diperlukan (ada di `lib/document-style.ts`): kepala halaman paket `inline-flex` menyisakan ±8px; widows/orphans 1.
- README paket menyebut ekstensi tabel bawaan — tidak ada di 3.1.0; dipakai paket terpisah.
- Belum diuji: kaki surat (footer), identitas/tujuan/tanda tangan di halaman, gambar, Safari/Firefox, HP.

Halaman uji: `/app/{slug}/editor-test/halaman`.

## Tahap 1 — urutan (2026-12-27): PDF dulu, lalu form surat

### 1a. PDF = layar — SELESAI KODE
`lib/document-page.ts` (tata letak umum) dipakai `buildLetterHtml`; gaya isi `documentBodyCss` sama dengan editor.
Uji lokal: A4 & F4 dengan kop, footer, atau keduanya — jumlah halaman dan awal tiap halaman sama (5/5, teks buatan).
Jarak kop/footer diatur di Pengaturan Surat (`header_gap`, `footer_gap`; tanpa migration).

Jebakan yang ditemukan:
- Chromium mengecilkan SELURUH halaman bila ada isi keluar area cetak → jangan pakai margin negatif.
- ProseMirror memakai `white-space: break-spaces` dan tanpa ligatur; PDF harus sama.
- Paket paginasi: kepala/kaki `inline-flex` (celah ±8px), garis tepi 1px mengurangi lebar tulis, `prosemirror-model` ganda.
- Ruang footer PDF = baris kosong `tfoot` + 0,3mm toleransi.

**Berubah untuk surat lama:** PDF yang dibuat ulang memakai tata letak baru (pembagian halaman bisa berbeda).

### 1b. Form surat — SELESAI KODE (2026-12-27), menunggu evaluasi user
`LetterPageEditor` di form surat keluar, nota, dan template: kop/identitas/tujuan/tanda tangan di kertas (simpul `docPart`,
tidak disimpan), toolbar, ganti halaman (`pageBreak`), layar penuh, pengaturan halaman dari Pengaturan Surat.
Uji lokal: layar 3 hal = PDF 3 hal; surat lama (tautan, kode, variabel) utuh setelah disimpan; surat ber-TTD terkunci.
Belum: berkas Word asli, Safari/Firefox, HP, ukuran & jenis huruf, gambar, nomor halaman.

## Blok "Rincian" (label : isian) — 2026-12-27
Diketik langsung di kertas. Simpul `fieldList > fieldRow > fieldLabel + fieldValue` (`components/document/field-nodes.ts`),
ukuran di `lib/document-fields.ts`, cetak di `lib/letter-render.ts`. Lebar label 25/35/50 mm. Enter = baris baru,
Enter di baris kosong terakhir = keluar, Tab pindah sel, tombol Rincian mengubah baris "Label : isian" yang diblok.
