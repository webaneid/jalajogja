# Retrofit Keamanan & SOP dari master-typescript

Ditulis 2026-12-24. Status: **RENCANA — belum ada kode yang diubah.**
Pembanding: `~/sites/master-typescript` commit `9facbe7`.

## 1. Kondisi terukur (2026-12-24)

| Pemeriksaan | Hasil |
|---|---|
| `bun run type-check` | lolos, 4/4 (dari cache turbo: input tidak berubah) |
| `bun audit` | 56: 2 critical, 19 high, 29 moderate, 6 low |
| Lint | belum pernah dikonfigurasi (`next lint` meminta setup) |
| Unit test | tidak ada; ada `apps/web/scripts/smoke-*.ts` |
| CI (`.github`), `bunfig.toml` | tidak ada |
| Header keamanan (CSP, HSTS, X-Frame) | tidak diset di `next.config.ts`/`middleware.ts` (Nginx VPS belum dicek) |

### Versi di bawah minimum master (§ 13 architecture-security)
| Pustaka | Terpasang | Minimum |
|---|---|---|
| next | 15.5.24 | 15.5.29 |
| better-auth | 1.6.31 | 1.7.16 |
| sharp | 0.35.4 | 0.35.5 |

Dua advisori critical: better-auth (magic link) — `lib/auth.ts` tidak terlihat memakai plugin itu; next (RCE
optimasi gambar SVG) — `dangerouslyAllowSVG` tidak diset. **Keduanya belum dibuktikan tidak terjangkau**;
tetap dinaikkan. better-auth 1.6 → 1.7 bisa mengubah perilaku: login, reset, sesi, custom domain wajib diuji.

## 2. Celah izin di luar modul Anggota

Terbukti dari membaca fungsinya (cukup punya akun dashboard tenant, peran apa pun):

| Aksi | File | Dampak |
|---|---|---|
| `saveMembershipConfigAction` | `settings/actions.ts` | ubah syarat/persetujuan keanggotaan forum |
| `saveDesignSettingsAction` (dan pasangannya `saveWebsiteSettingsAction`) | `settings/website/actions.ts` | ubah tampilan website |
| `deleteLetterAction` | `letters/actions.ts` | hapus surat |
| `getLaporanBukuBesarAction` | `finance/actions.ts` | baca buku besar |

Kandidat dari pemindaian teks, **belum diverifikasi** (sebagian bisa sah atau dijaga helper):
`letters/actions.ts` (16 lainnya), `finance/actions.ts` (laporan & pencarian), `finance/billing/actions.ts`
(termasuk fulfillment/resi), `website/pesan`, `confirmWaConnectionAction`, `api/media/{list,upload,recrop,metadata}`,
`api/wa/{status,qr}`, `api/instagram/oauth/*`, `api/events/.../certificate`, `api/documents/[id]/file`,
`api/letters/[id]/generate-pdf`, `api/ref/*`. `settings/addons` memakai cek `role` manual.

Halaman admin: hanya sebagian modul punya guard di layout; `members`, `accounts`, `pengurus`, `media`,
`settings` tidak.

## 3. Yang diambil dari master

| Standar master | Di sini | Keputusan |
|---|---|---|
| SOP 6 langkah | belum ada | **diambil** → `docs/SOP.md` |
| Guard izin terpusat, bukan per-handler | manual, sering terlewat | **diambil** (R1) |
| Security gate penutupan fase | hanya pengingat | **diambil**, versi ringan (R3) |
| Auditor: verdict, mode BANTAH, pertanyaan perburuan | auditor dasar | **diambil** (R3) |
| Versi aman + `minimumReleaseAge` | tidak ada | **diambil** (R0, R3) |
| Lint di gerbang | tidak ada | **diambil** (R3) |
| Jeda login bertingkat (ADR-0011) | tidak ada | diambil, fase R4 |
| Header keamanan berlapis, CSP report-only (ADR-0013) | tidak ada | diambil, fase R4 |
| Audit log perubahan data | tidak ada | diambil untuk anggota (butuh migration) |
| "Memberi hak = subset check" | belum diperiksa di kelola pengguna/peran | diperiksa di R2 |
| 2FA, cookieCache, UU PDP (consent, hapus, retensi) | belum diperiksa | dicatat, fase terpisah |
| Branch `develop` + staging, Elysia, Caddy, next-intl, kit | arsitektur berbeda | **tidak diambil** |

## 4. Fase

| Fase | Isi | Selesai bila |
|---|---|---|
| R0 | Naikkan next, better-auth, sharp, dan paket high yang bisa naik tanpa perubahan mayor | type-check, build, uji login/upload, `bun audit` turun |
| R1 | Helper guard tunggal (`requireTenant(slug, modul, level)`, `requireMemberInTenant`, `requireProfileInTenant`); pakai di modul Anggota/Akun dulu (= Fase 0 `arsitektur-anggota-upgrade.md`) | smoke "peran tak berhak ditolak" hijau, auditor bersih |
| R2 | Verifikasi satu per satu kandidat § 2 lalu pasang guard, termasuk halaman; periksa anti-eskalasi peran | skrip pemindai izin nol temuan tanpa pengecualian beralasan |
| R3 | Pemindai izin masuk `type-check`/pre-commit, ESLint, security gate, auditor mode BANTAH, `bunfig.toml`, pointer `docs/SOP.md` di CLAUDE.md | commit dengan action tanpa guard ditolak |
| R4 | Header keamanan, jeda login | uji di production report-only dulu |

Urutan yang diusulkan: **R1 → R0 → R2 → R3 → Fase 1–4 upgrade Anggota → R4**. R1 duluan karena celahnya
bisa dipakai sekarang dan perubahannya kecil.
