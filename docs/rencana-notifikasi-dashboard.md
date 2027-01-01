# Pengumuman antar-organisasi (lonceng dashboard)

Status: **selesai kode** (2027-01-02), belum di-push. **Tanpa tabel dan tanpa migration baru.**

Keputusan user: jangan membuat modul atau tabel baru; kembangkan modul Pengumuman (`rencana-pengumuman.md`) dan
atur lewat hak akses.

| Arah | Cara |
|---|---|
| IKPM Pusat → organisasi | Pengumuman biasa, Sasaran **Organisasi (pengurus)**; hanya owner, ketua, sekretaris Pusat |
| Platform → organisasi | Form di `/platform/settings` |
| Laporan Tahunan terkirim → Pusat | Otomatis; hanya untuk pengurus Pusat yang punya akses laporan |

- Disimpan di `announcements` milik tenant Pusat; `source` berawalan `org` (`lib/org-audience.ts`). Status baca di
  `announcement_reads` Pusat. Kiriman ini tidak pernah tampil di website.
- Dashboard memakai lonceng dan popup urgent yang sama dengan website. Halaman baca: `/app/{slug}/pengumuman/masuk`.
- Urgent = popup. Satu arah, tanpa email/WhatsApp.
- Butuh satu tenant bertipe pusat yang aktif.
