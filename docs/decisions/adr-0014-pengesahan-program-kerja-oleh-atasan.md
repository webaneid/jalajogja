# ADR-0014 — Program kerja disahkan oleh atasan divisi

Status: Accepted (2026-12-30). Supersedes ADR-0013 pada bagian "siapa mengesahkan"; bagian lain tetap berlaku.

## Keputusan
- Hierarki memakai `divisions.parent_id` ("induk divisi"). Pengurus divisi induk (sedalam apa pun) melihat dan
  memutuskan (sahkan, kembalikan, buka revisi, tunda, batalkan) program divisi di bawahnya.
- Ketua Umum = peran Ketua yang menjabat di Pengurus Harian atau divisi tanpa induk: bisa memutuskan semua.
  (Selama belum ada induk sama sekali: semua peran Ketua.) Untuk divisi tingkat 2 ke bawah hanya
  cadangan (tidak masuk angka menu dan "sahkan semua").
- Owner bisa semuanya, mewakili siapa pun.
- Induk hanya diatur Owner/Ketua/Sekretaris. Divisi yang punya bawahan tidak bisa dihapus.

## Akibat
Ketua 1/2 dengan peran Ketua tetap melihat dan mengisi semua divisi, tetapi hanya mengesahkan bawahannya. Selama induk
belum diisi, perilaku sama dengan sebelumnya.
