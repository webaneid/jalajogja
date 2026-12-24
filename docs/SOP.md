# SOP — Alur Kerja Wajib (Jalakarta)

Diadaptasi 2026-12-24 dari `~/sites/master-typescript/docs/SOP.md`, disesuaikan ke project ini
(commit di `main`, tanpa staging/CI, verifikasi lewat smoke script + browser).

## 6 Langkah — tidak boleh dilompati

### 1. Rencana
- Tulis/perbarui `docs/arsitektur-<fitur>.md` SEBELUM kode: tujuan, desain, scope, yang TIDAK dikerjakan,
  siapa boleh melakukan apa (tabel izin), risiko, cara uji.
- Keputusan produk yang belum jelas → tanya user. Keputusan arsitektur besar → ADR baru.
- Baca bagian relevan `docs/lessons-learned.md` dan `~/sites/master-typescript/docs/pitfalls.md`.

### 2. Eksekusi
- Hanya scope di rencana. Temuan baru dicatat, tidak dikerjakan diam-diam.

### 3. Type check + uji — WAJIB
```bash
bun run type-check            # nol error
bun run build                 # sebelum dianggap selesai bila menyentuh route/halaman
```
- Aturan izin dan operasi data baru WAJIB punya skrip regresi (`apps/web/scripts/smoke-*.ts`, DB lokal saja),
  termasuk kasus "pihak tidak berhak ditolak". Skrip harus pernah terlihat GAGAL sebelum perbaikan.

### 4. Security check — WAJIB
- `bun audit` (catat perubahan jumlah high/critical).
- Skill `jalakarta-security-review` untuk file yang diubah.
- Subagent `security-auditor` bila menyentuh auth/sesi/password, izin, data pribadi, upload, ekspor/impor,
  pembayaran, atau lintas tenant. Temuan Critical/High diverifikasi ulang (coba bantah) lalu diperbaiki.
- Hasil dicatat di bagian `## Audit Keamanan` dokumen fitur.

### 5. Tutup
- Perbarui dokumen arsitektur (status), `docs/lessons-learned.md`, "Status Project" di CLAUDE.md.
- Uji browser; yang belum diuji ditulis "belum diuji".
- Commit hanya setelah langkah 3–4. Push hanya bila user memintanya.

### 6. Fase berikutnya
- Jangan mulai sebelum fase sebelumnya lolos langkah 3–5.

## Aturan izin (berlaku untuk semua kode admin)
- SETIAP Server Action, route handler, dan halaman admin memeriksa izin modulnya sendiri.
  Guard di layout atau menu tersembunyi BUKAN pengaman.
- Setiap ID dari client dibuktikan milik tenant yang sedang login sebelum dibaca/diubah.

## Hotfix keamanan
Boleh melewati dokumen rencana baru, TIDAK boleh melewati langkah 3 dan 4; dicatat di lessons-learned.
