# Lessons Learned

> Format tiap entri: tanggal, masalah, root cause, fix, pencegahan.
> Diekstrak dari log kronologis lama di `CLAUDE.md` (yang sebelumnya menumpuk 16.000+ baris
> tanpa pernah dipangkas) — hanya entri dengan lesson preventif genuinely non-obvious yang
> dipertahankan di sini. Tambahkan entri baru di sini langsung (bukan menumpuk narasi sesi di
> CLAUDE.md lagi), urut dari terbaru ke terlama.

---

## [2027-01-02] Build di VPS mati: "JavaScript heap out of memory"
**Root cause:** Node membatasi memori sekitar 2 GB; pemeriksaan tipe melewatinya sesudah proyek membesar. Laptop tidak
memperlihatkannya.
**Fix:** batas 4 GB di skrip `build` (`apps/web/package.json`).
**Pencegahan:** bila build di server gagal, jangan `pm2 restart` — folder `.next` sudah tidak lengkap.

## [2027-01-01] Tombol berhasil di layar, tetapi tidak tersimpan
**Gejala:** "Kirim Surat" tampak berhasil, status di database tetap draf. Menyetujui mitra gagal tanpa pesan.
**Root cause:** (1) layar mengubah state sendiri sesudah memanggil action yang tidak menulis kolom `status`
(`createLetterAction` selalu `draft`, `updateLetterAction` tidak menyentuhnya). (2) ID pengguna disimpan ke kolom yang
FK-nya menunjuk `officers`.
**Pencegahan:** uji tombol dengan membaca database atau memuat ulang halaman, bukan dari tampilan. Sebelum mengisi kolom
`*_by`, cek FK-nya di `create-tenant-schema.ts`: sebagian menunjuk `users`, sebagian `officers`.

## [2026-12-26] Query lewat koneksi lain di dalam transaksi = aplikasi bisa macet total
**Gejala:** tidak muncul di uji satu orang. Dengan ±10 permintaan bersamaan, pool (10, dipakai semua tenant) habis:
tiap transaksi memegang koneksi sambil menunggu koneksi kedua. Postgres tidak mendeteksinya sebagai deadlock.
**Pencegahan:** di dalam `db.transaction`, jangan panggil `db`/`tenantDb`/helper global. Hitung sebelum transaksi, atau
berikan `{ ...tenantDb, db: tx }`. Uji jalur publik dengan ≥15 panggilan paralel.

## [2026-12-26] Setting jsonb berisi string angka terbaca sebagai `number`
**Gejala:** ID Meta Pixel tersimpan benar tetapi skrip tidak pernah terpasang.
**Root cause:** Drizzle + postgres-js mem-parse jsonb dua kali: `"123"` → `123`; di atas 2^53 nilainya berubah.
**Pencegahan:** untuk setting yang bisa berisi angka saja, baca teksnya (`value #>> '{}'`). Uji fitur integrasi dengan
melihat hasil di halaman, bukan hanya berhasil tersimpan.

## [2026-12-26] `notFound()` di halaman tidak melindungi `generateMetadata`
**Gejala:** `/{tenantA}/usaha/{id milik tenant B}` menjawab 404, tetapi nama usahanya ada di isi respons.
**Root cause:** metadata dirender terpisah dari badan halaman; query-nya `by id` ke tabel global tanpa `tenant_memberships`.
**Pencegahan:** query metadata wajib sama batasnya dengan badan halaman (`lib/directory-meta.server.ts`). Uji dengan
mencari nama data tenant lain di seluruh respons, bukan hanya `<title>` atau kode status.

## [2026-12-25] Memberi peran baru hak menerbitkan isi editor = memperluas permukaan sematan HTML
`sanitizeEmbedHtml` membuang script tetapi membiarkan `style`/`class`, sehingga sematan bisa menutup layar dengan
tautan palsu. Untuk Pengumuman (penulisnya bisa tanpa hak website) sematan bergaya dibuang saat tampil
(`withoutStyledEmbeds`). **Post masih memakai aturan lama.** Saat menambah modul berisi editor, periksa siapa
penulisnya, bukan hanya apakah script sudah disaring.

## [2026-12-24] Simpan "hapus semua lalu sisipkan" mengganti ID dan menghapus data turunan
**Gejala:** setiap simpan data usaha/pesantren/pendidikan mengganti ID (URL publik berubah, data mitra ikut terhapus CASCADE); gagal di tengah jalan menghilangkan data; gagal memuat lalu simpan mengosongkan semuanya.
**Root cause:** pola replace-all tanpa transaksi, ID tidak ikut dikirim, dan `fetch` gagal diperlakukan sebagai daftar kosong.
**Pencegahan:** koleksi milik anggota disimpan lewat `lib/member-data/collections.server.ts` (cocokkan per ID, satu transaksi); server mengembalikan ID dan form menyimpannya; form tidak boleh menyimpan bila data gagal dimuat.

---

## [2026-11-21] Image GOWA `:latest` kedaluwarsa → "Client outdated (405)", QR gagal 502; update image mengganti nama env auth
**Gejala:** Scan QR di `/settings/notifications` → "Gagal ambil QR dari GOWA" (502). Log GOWA: `Client outdated (405) connect failure` + `QR channel closed without receiving image`. Semua tenant terdampak, bukan hanya satu.
**Root cause:** container GOWA berumur 4 minggu; WhatsApp menolak versi protokol klien lama. Setelah `docker compose pull gowa`, container versi baru menolak start (`APP_BASIC_AUTH is empty`) karena env auth diganti namanya dari `BASIC_AUTH_CREDENTIAL` → `APP_BASIC_AUTH`; Nginx lalu membalas 502 HTML dan aksi connect menampilkan "Gagal membuat device".
**Fix:** `docker-compose.yml` set `APP_BASIC_AUTH` (nama lama dipertahankan untuk kompatibilitas). Volume `gowa_data` tidak disentuh, sesi/device tetap ada.
**Pencegahan:** image `:latest` bisa berubah perilaku/env tanpa peringatan — setelah `pull`, selalu cek `docker compose logs gowa` dan `ps` (healthy) sebelum menganggap selesai. Update image GOWA berkala (WA mewajibkan klien terbaru); gejala "QR gagal + 500 QR channel closed" = cek dulu log GOWA untuk `Client outdated`.

---

## [2026-11-04] Heredoc multi-baris (`<<'SQL'`) rusak saat ditempel ke terminal user — beri perintah SATU BARIS pendek
**Gejala:** perintah `docker compose exec ... psql <<'SQL' ... SQL` yang ditempel ke SSH user terpotong (penutup menjadi `SQ`), terminal menunggu input tak berujung dan diagnosis gagal.
**Akar masalah:** menempel blok multi-baris ke terminal SSH tidak andal (terpotong/wrap, indentasi masuk ke heredoc).
**Pencegahan:** untuk perintah yang user jalankan di VPS: (1) satu baris pendek dengan `psql -Atc "..."`; (2) loop ditulis satu baris dengan `</dev/null` pada `docker compose exec` (lihat lesson 2026-11-03 soal `while read`); (3) bila benar-benar panjang, jadikan skrip di repo (`scripts/…`) yang user jalankan setelah `git pull`. Jangan pernah heredoc multi-baris, dan beri tahu user menekan Ctrl+C bila terminalnya sudah menggantung.

## [2026-11-03] Modul Pengajuan Produsen — empat pola yang hampir lolos ke production
1. **Nama bucket/objek yang diturunkan dari slug bisa bertabrakan dengan slug lain.** `tenant-{slug}-private` bertabrakan dengan bucket PUBLIK tenant bersluk `{slug}-private` (kebijakan publik-baca ikut menempel pada berkas "privat"). Fix: prefiks berbeda (`private-{slug}`) + `ensurePrivateBucket` fail-closed bila bucket sudah punya kebijakan. Pencegahan: nama sumber daya turunan slug HARUS dari namespace yang tidak bisa dibentuk oleh slug lain.
2. **Menggabung array hasil unggahan berdasarkan POSISI membuat autosave basi menghapus data.** Klien mengirim daftar lebih pendek/urutan berbeda → foto yang baru diunggah terpotong atau menempel ke contoh yang salah. Fix: gabung per ID yang dikenal server; entri yang tak ada di kiriman klien DIPERTAHANKAN; penghapusan hanya lewat aksi hapus eksplisit; rujukan berkas hanya diubah server.
3. **Operasi lintas-schema tidak bisa satu transaksi.** Persetujuan = INSERT produsen + UPDATE status (schema tenant) + INSERT `producer_logins` (schema public). Pola yang benar: bagian yang bisa di-rollback di dalam TX, bagian lintas-schema DIPASANG PALING AKHIR di dalam blok TX (kegagalannya me-rollback semuanya), dan hanya satu celah tersisa (commit gagal setelah login tersisip) yang dikompensasi di `catch`. Baris yatim yang menghalangi UNIQUE (login tanpa produsen) dibersihkan secara eksplisit, bukan dibiarkan memunculkan galat membingungkan.
4. **Rate limit/validasi tidak cukup tanpa memeriksa dulu hal yang murah.** Pemrosesan gambar (Sharp) harus berjalan SESUDAH cek status draf/izin, dengan batas piksel kecil dan batas konkurensi global — rate limit per-akun tidak melindungi memori server dari banyak akun sekaligus.
**Catatan pengujian:** (a) DB dev lokal sering tertinggal migration → `select *` pada tabel yang bertambah kolom gagal di skrip uji; pakai kolom eksplisit dan jalankan migration yang tertinggal. (b) Uji XSS dengan regex yang mencocokkan teks ter-escape memberi kegagalan palsu — periksa TAG/ATRIBUT sungguhan. (c) Turbo tidak meneruskan env shell ke `bun run dev` (strict env); uji rute berbasis env dengan `next dev` langsung dari `apps/web`. (d) Skrip regresi data-nyata yang mengubah DB WAJIB menolak jalan di luar localhost.

## [2026-11-03] Diagnosis lewat loop `while read` + `docker compose exec` hanya memeriksa SATU baris
**Masalah:** untuk mencari tabel yang masih menunjuk ke `producers`, saya memberi pengguna loop `... | while read k; do docker compose exec -T postgres psql ... done`. `docker compose exec` ikut membaca stdin, jadi daftar tabel habis dimakan iterasi pertama: loop berhenti setelah 1 tabel dan kesimpulan ("hanya batch yang menahan") salah — tabel lain (289 baris `invoice_items`) baru ketahuan di putaran berikutnya.
**Pencegahan:** perintah yang membaca stdin di dalam loop WAJIB `</dev/null`, atau baca daftar dari berkas (`done < daftar.txt`). Untuk diagnosis jarak jauh, lebih baik satu query katalog (`pg_constraint`) + satu `UNION ALL` daripada loop.

## [2026-11-03] Pesan galat FK yang menyebut satu penyebab padahal ada banyak
**Masalah:** `deleteProducerAction` memetakan SEMUA galat 23503 ke "dipakai produk". Produsen yang produknya sudah dipindah masih ditahan riwayat pesanan/pengiriman/batch, sehingga pesan menyesatkan dan pengguna mengira data belum bersih.
**Fix:** pesan menyebut semua kemungkinan (pesanan, pengiriman, batch, produk) dan jalan keluarnya (nonaktifkan). **Pelajaran:** `ON DELETE RESTRICT` pada tabel riwayat memang sengaja; jangan pernah menyarankan menghapus paksa riwayat — nonaktifkan/arsipkan.

## [2026-11-03] Skrip uji di `apps/web/scripts/` ikut `tsc`: `bun:test` dan pembersihan berbasis nama
**Masalah 1:** `import { mock } from "bun:test"` tidak punya tipe di tsc proyek → `type-check` merah. **Fix:** muat dinamis tanpa tipe (`await import("bun:" + "test")`).
**Masalah 2:** pembersihan skrip uji menghapus produk menurut penanda nama, tetapi produk buatan fungsi aplikasi (`createProducerProduct`) tidak bernama penanda → produsen uji tertahan FK RESTRICT dan tersisa. **Pencegahan:** bersihkan menurut ID/produsen induk yang dibuat skrip (dan daftar `made.*`), bukan hanya menurut nama; selalu verifikasi sisa data dengan `SELECT count(*)` setelah skrip.
**Masalah 3:** DB dev lokal tertinggal migration (0069 belum jalan) → uji gagal di INSERT. Cek `\d tabel` / jalankan migration yang hilang sebelum menyimpulkan kode salah.

## [2026-11-03] `normalizePhone` longgar — jangan jadikan satu-satunya validasi untuk pembatas
`normalizePhone("abc")` menghasilkan `+62abc`. Untuk nilai yang dipakai MEMBATASI (voucher personal) tambahkan pemeriksaan bentuk E.164 (`/^\+[1-9]\d{7,14}$/`) setelah normalisasi; admin `validateVoucherData` belum melakukannya (tidak berbahaya: pembatas tak cocok = voucher tak terpakai).

## [2026-11-03] `renderBody` menyisipkan atribut node Tiptap tanpa escape → stored XSS lewat Server Action

- **Gejala (ditemukan audit fitur Syarat Produsen):** `lib/letter-render.ts` meng-escape teks dan `href` mark link, tetapi `color` (mark `textStyle`/`highlight`),
  `textAlign`, `level` heading, dan `url` blok `relatedLinkBlock`/`embedBlock` masuk ke HTML mentah. JSON Tiptap dikirim klien ke Server Action tanpa validasi struktur,
  jadi pengguna dengan akses penuh modul bisa menyisipkan `color:'x" onmouseover="..."'` tanpa lewat editor.
- **Mitigasi di fitur syarat produsen:** `renderProducerTermHtml()` (`lib/producer-terms.server.ts`) = `renderBody` + `sanitize-html` daftar putih (tanpa iframe/script, style hanya color/background-color/text-align dengan regex).
- **DIPERBAIKI di renderer bersama 2026-11-03 (disetujui user):** `lib/letter-render.ts` kini whitelist nilai atribut — `safeColor` (hex/rgb/hsl/nama), `safeAlign` (enum), `safeHeadingLevel` (1–6), `safeColumns`, `sanitizeImgSrc` (tolak `javascript:`/`data:` non-raster), url `relatedLinkBlock`/`embedBlock` lewat `sanitizeLinkHref`. Nilai di luar daftar DIBUANG (bukan di-escape). Diuji 12 skenario (payload serangan + konten normal). `renderProducerTermHtml` tetap memakai `sanitize-html` sebagai lapis kedua.
- **Pola:** HTML yang dirakit dengan template string dari data JSON bebas WAJIB di-escape/di-whitelist per atribut, atau disanitasi di titik render; "teks sudah di-escape" tidak berarti atribut aman.

## [2026-11-02] Edit file besar lewat skrip: `str.index(penanda)` yang tidak unik MENGGANDAKAN isi file
**Masalah:** Memindahkan satu blok di `cart/actions.ts` (±1.200 baris) lewat skrip Python: `end = s.index("  try {\n    const token = ...")` ternyata mengembalikan kemunculan PERTAMA (di fungsi lain, sebelum blok yang dipindah). `s[:a] + s[end:]` dengan `end < a` menggandakan ±350 baris; `tsc` langsung gagal (identifier ganda), tetapi pemulihan "matematis" dari file rusak tidak berhasil.
**Fix/pemulihan:** ambil versi bersih dari git (`git show HEAD:path`), terapkan ulang tiap perubahan dengan penunjuk yang DIVERIFIKASI unik (`assert s.count(old) == 1`), cek `git diff --stat` kecil.
**Pencegahan:** untuk edit multi-baris lewat skrip, wajib `assert count == 1` pada setiap penunjuk dan hitung indeks akhir SETELAH indeks awal (`s.index(x, awal)`); lebih baik pakai alat Edit untuk perubahan yang dapat ditempatkan persis. Commit kerja yang sudah baik SEBELUM operasi pemindahan besar supaya ada titik pulih.

---

## [2026-11-02] Cache "tercakup" dari API eksternal: jawaban KOSONG karena galat ≠ jawaban kosong yang sah
**Masalah:** Pencarian tujuan RajaOngkir lokal-dulu (`ro_search_log`) mencatat query yang sudah diambil agar tak diulang. `searchDestinations` mengembalikan `[]` untuk SEMUA respons non-OK. Galat sesaat upstream (500/401/key salah) jadi "0 hasil, tidak terpotong" dan, untuk query satu-kata, membuat semua perpanjangannya dianggap tercakup 90 hari → lokasi sah tak pernah ditemukan. Ditemukan audit sebelum deploy.
**Fix:** hanya 404 yang berarti "tidak ada hasil"; galat lain DILEMPAR (alur degraded). Jawaban 0 hasil hanya dipercaya 24 jam. Smoke test (`scripts/smoke-ro-destinations.ts` skenario 10) menjaganya.
**Pencegahan:** setiap cache/log "sudah diambil" atas API eksternal WAJIB membedakan kosong-sah dari galat; jangan pernah menyimpan hasil dari jalur galat. Pelajaran sampingan: skrip di `apps/web/scripts/` ikut `tsc` — jalankan `type-check` SEBELUM commit/push walau hanya menambah skrip (commit 3104ec6 sempat merusak type-check).

---

## [2026-11-01] `return { error }` di dalam `db.transaction(...)` Drizzle MENG-COMMIT — validasi baru WAJIB sebelum penulisan pertama
**Masalah:** Saat menambah validasi baris pengiriman (`resolveLineProducers`) ke `checkoutAction`, validasi itu saya taruh di blok "insert shipping lines" yang berada SETELAH insert invoice, invoice_items, pengurangan stok, dan pemakaian voucher di transaksi yang sama. Penolakannya berbentuk `return { error }`; callback transaksi tidak melempar, sehingga Drizzle COMMIT semuanya. Hasilnya (untuk klien basi/tab lama): invoice `pending` yatim tanpa baris pengiriman, voucher terpakai (`usedCount` naik) dan checkout ulang memakainya dua kali, invoice Rp 0 jadi `paid` + stok berkurang padahal pelanggan melihat error. Ditemukan audit, sebelum deploy.
**Root cause:** semua `return { error }` lain di transaksi itu sengaja diletakkan SEBELUM penulisan pertama — itu satu-satunya yang membuat pola "return error" aman; konvensi tak tertulis ini mudah dilanggar saat menambah validasi di titik yang kebetulan sudah punya data yang dibutuhkan.
**Fix:** validasi dipindah ke tepat setelah `resolvedItems` selesai dan sebelum stok/voucher/insert invoice; blok pengiriman hanya memakai hasilnya.
**Pencegahan:** (1) di dalam `db.transaction`, penolakan setelah penulisan pertama HARUS `throw` (lalu ditangkap di luar), bukan `return`; (2) tiap kali menambah validasi ke aksi bertransaksi, jalankan: `awk 'NR>N && /return \{ error/'` dari baris penulisan pertama — hasil harus kosong; (3) validasi yang hanya butuh input + data DB read-only dipanggil di AWAL transaksi.

---

## [2026-11-01] Objek `Date` di dalam template `sql\`...\`` mentah membuat query gagal (driver postgres-js); cron yang menelan error per-tenant membuat "uji sukses" palsu
**Masalah:** Cron `cleanup-resi` memakai `sql\`coalesce(${L.shippedAt}, ${L.updatedAt}) <= ${cutoff}\`` dengan `cutoff` bertipe `Date`. Di production setiap tenant gagal dengan `TypeError: The "string" argument must be of type string or an instance of Buffer ... Received an instance of Date` (dari driver, bukan Drizzle). Uji manual pertama tetap menampilkan `{"deleted":0,"failed":0}` karena error per-tenant ditangkap `try/catch` lalu hanya di-`console.error` — respons tidak mencerminkan kegagalan sama sekali. Operator mengira cron sehat; baru ketahuan dari membaca log PM2.
**Root cause:** operator Drizzle (`lte`, `gte`, `eq`) memetakan `Date` lewat kolom bertipe timestamp; `sql\`...\`` mentah TIDAK — nilai `Date` diteruskan apa adanya ke driver yang tak bisa men-serialize-nya.
**Fix:** `${cutoff.toISOString()}::timestamptz` di template mentah; respons cron kini memuat `tenantsSkipped` (daftar slug yang querynya gagal).
**Pencegahan:** (1) di `sql\`...\`` mentah jangan pernah menyisipkan `Date` — pakai `.toISOString()` + cast, atau operator Drizzle; (2) cron/job yang membungkus kegagalan per-unit dengan try/catch WAJIB menaruh hitungan/daftar kegagalan di respons (bukan hanya log), dan uji "sukses" harus memeriksa field itu — `deleted:0` bisa berarti "tidak ada data" ATAU "semua gagal"; (3) saat menguji cron di production, buat satu baris data yang memenuhi syarat (mis. ubah `shipped_at` ke > 30 hari lalu) supaya hasil `0` tidak ambigu.

---

## [2026-10-31] Nama schema tenant = `tenant_` + slug APA ADANYA (tanda hubung TIDAK diganti underscore)
**Masalah:** Komentar diagnosa di header migration `0075` menyarankan `replace(slug,'-','_')` — untuk tenant ber-tanda-hubung (mis. `pc-ikpm-jogjakarta`) query akan menuju schema yang tidak ada (`tenant_pc_ikpm_jogjakarta`), padahal schema aslinya `"tenant_pc-ikpm-jogjakarta"`. Ketahuan oleh audit subagent; sebelumnya user juga sempat salah mengetik nama schema begitu saat mengecek constraint 0074.
**Fix:** semua migration/diagnosa memakai `format('%I', 'tenant_' || slug)` (di-quote, persis seperti 0070/0074/0075); `createTenantDb` juga `tenant_${slug}` (validateSlug mengizinkan `-`).
**Pencegahan:** tulis SQL manual untuk schema tenant dengan identifier ber-quote (`"tenant_pc-ikpm-jogjakarta"`), jangan menebak aturan penamaan; uji query diagnosa dengan slug ber-tanda-hubung di Postgres sementara sebelum diserahkan ke user.

---

## [2026-10-31] Cek-lalu-hapus/cek-lalu-simpan terpisah = balapan; error Postgres dari Drizzle ≥0.44 ada di `.cause`, bukan `.code`
**Masalah:** Audit produsen menemukan dua pola yang sama: (1) hapus produsen "cek dipakai produk → baru DELETE" — produk yang baru dipasangi produsen di sela dua langkah itu diam-diam jadi "internal" lewat FK `ON DELETE SET NULL`; (2) "cek duplikat → INSERT" — dua klik bersamaan lolos keduanya, tanpa unique index sebagai jaring pengaman.
**Fix:** (1) satu pernyataan `DELETE ... WHERE id=$1 AND NOT EXISTS (...) RETURNING id` + FK diubah ke `ON DELETE RESTRICT` (database yang menolak, bukan aplikasi); (2) unique index parsial `(source_type, source_id)` + aksi menangkap SQLSTATE `23505`/`23503` dan membalas pesan ramah. Migration 0075 melewati tenant yang sudah punya duplikat (NOTICE) alih-alih gagal total, dan diuji di Postgres sementara (index, idempotensi, penolakan duplikat, penolakan hapus).
**Pencegahan:** (a) Aturan yang HARUS dijaga integritasnya (unik, "jangan hapus bila dipakai") ditegakkan di DATABASE (unique index / FK RESTRICT); pengecekan di aplikasi hanya untuk pesan yang ramah. (b) Drizzle ≥0.44 membungkus error driver dalam `DrizzleQueryError` — kode SQLSTATE ada di `err.cause.code`; pakai `lib/pg-error.ts` `pgErrorCode(err)`, jangan baca `err.code` langsung. (c) Migration yang menambah constraint WAJIB mendiagnosa data lama dulu dan tidak boleh membuat deploy gagal.

---

## [2026-10-30] Ikon "kembali ke ikon Next.js": file-based `favicon.ico` menyuntik `<link>` ke SEMUA halaman; folder `app/favicon.ico` tak bisa jadi Route Handler
**Masalah:** Semua tenant menampilkan ikon generik di tab/iPhone/Android padahal favicon sudah diatur. HTML produksi ternyata SUDAH memuat ikon tenant, tetapi `app/favicon.ico` (file-based) menyuntik `<link rel="icon" href="/favicon.ico" sizes="32x32">` ke setiap halaman dan bersaing dengan ikon tenant; manifest `/manifest.webmanifest` milik platform untuk semua tenant; `apple-touch-icon` berupa WebP (iOS butuh PNG); middleware mengecualikan `favicon.ico`/manifest sehingga custom domain tak pernah ter-rewrite ke tenant.
**Fix:** endpoint PNG per tenant `/{slug}/tenant-icon/{32|48|180|192|512}` (Sharp, dibaca dari bucket tenant via SDK S3), manifest per tenant, hapus `app/favicon.ico` (redirect di `next.config` khusus host platform), cabut `favicon.ico`+`manifest.webmanifest` dari pengecualian middleware.
**Pencegahan:** (1) Diagnosis ikon WAJIB lewat `curl` HTML produksi + `<link>` aktual, bukan menebak dari `metadata.icons`. (2) File convention `app/favicon.ico`/`icon.*` di ROOT menyuntik tautan ke semua halaman dan tidak bisa ditimpa per-tenant — jangan pakai bila ikon harus per-tenant. (3) Folder `app/favicon.ico/route.ts` di root GAGAL build (diperlakukan sebagai metadata) — pakai redirect `next.config` atau versi bersarang di `[tenant]/`. (4) Endpoint publik yang memproses gambar dari bucket WAJIB: HEAD cek ukuran sebelum unduh, whitelist format raster (tolak SVG), cache negatif, dan baca hanya dari bucket tenant itu sendiri.

---

## [2026-10-30] Email tujuan yang diketik pelanggan anonim = vektor relay spam/phishing; transport SMTP tanpa pool = cron memicu blokir penyedia
**Masalah (ditemukan di security review Fase 2, sebelum deploy):** Notifikasi email dikirim ke alamat yang diketik pelanggan saat checkout/pendaftaran (tanpa verifikasi — bisa milik orang lain). Penyerang bisa memakai email korban dan mengisi kolom nama dengan tautan → email "resmi" dari tenant membawa tautan penyerang, ke satu alamat berkali-kali (batas checkout 120/10 menit/IP terlalu longgar). Terpisah: `buildTransport` membuat koneksi SMTP baru tiap email — cron pengingat yang memanggil `void notifyWa()` dalam loop memicu ratusan koneksi serentak.
**Fix:** `cleanPersonName()` membuang URL/domain/format dari nama di jalur email; `checkRateLimit('notif-email:<alamat>', 10, 1 jam)` per penerima; transport di-cache + `pool` (3 koneksi, 5 email/detik).
**Pencegahan:** Setiap kanal keluar (email/WA/SMS) yang tujuannya berasal dari input publik WAJIB: (1) menetralkan teks input pengguna yang ikut masuk isi pesan (URL, format), (2) punya batas per-penerima, bukan hanya per-IP. Setiap pengiriman massal dari cron WAJIB lewat transport ber-pool/antrean.

---

## [2026-10-30] "Kosongkan password = pertahankan yang lama" + host yang bisa diubah = pencurian kredensial; tombol "Tes" = pemindai jaringan
**Masalah (ditemukan di security review, sebelum deploy):** Form SMTP tenant memakai pola umum "kolom password kosong = pakai yang tersimpan". Admin mana pun yang berhak mengelola SMTP bisa mengganti `host` ke server miliknya, mengosongkan password, lalu Simpan/Tes — server mendekripsi password tersimpan dan mengirimkannya (SMTP AUTH) ke host penyerang. Terpisah: `host` bebas diisi membuat tombol "Tes" bisa diarahkan ke `postgres:5432`/`minio:9000`/IP privat, dan pesan error koneksi membocorkan port terbuka (SSRF).
**Fix:** `keepsSameCredentialTarget()` — password lama hanya dipertahankan bila host+user tidak berubah, selain itu wajib diisi ulang (save DAN test). `isDisallowedSmtpHost()` menolak nama tanpa titik (service Docker), localhost, `*.local/.internal`, IP privat/loopback/link-local.
**Pencegahan:** Setiap fitur "secret tersimpan boleh dikosongkan di form" WAJIB mengikat secret itu ke tujuan/identitas yang sama (host+user, URL, dst); perubahan tujuan = secret harus diketik ulang. Setiap fitur yang membuat server membuka koneksi ke alamat yang diketik pengguna WAJIB menolak alamat internal. DNS rebinding tidak tertutup penuh oleh cek string — risiko diterima karena pengguna sudah terautentikasi dan berhak kelola tenant.

---

## [2026-10-30] Guard tenant di `layout.tsx` TIDAK melindungi `generateMetadata`/page — Next.js merender paralel
**Masalah:** Log produksi penuh `relation "tenant_sitemap.txt.settings" does not exist` (juga slug acak lain) dari bot yang membuka `/sitemap.txt`, `/wp-login.php`, dst. Request jatuh ke route dinamis `[tenant]`, lalu query ke schema yang tidak ada → 500 + log berisik. Tercatat sebagai Technical Debt sejak 2026-09-13.
**Root cause:** `layout.tsx` sudah punya cek `tenants.isActive` + `notFound()`, tapi Next.js menjalankan layout, `page`, dan `generateMetadata` PARALEL — guard di layout tidak menghentikan query di dua lainnya. Asumsi sebelumnya "`getTenantSeoBase()` selalu aman" hanya benar kalau ia satu-satunya yang menyentuh DB: ia mengembalikan fallback (bukan melempar) untuk tenant palsu, jadi `createTenantDb(slug)`/`fetch*Entries` yang dipanggil sesudahnya (atau paralel, seperti `page.tsx` beranda) tetap crash. 22 `generateMetadata` + 12 route sitemap per-jenis + 5 page terdampak.
**Fix:** `lib/tenant-active.ts` → `isActiveTenant(slug)` (`React.cache`, satu query per request). Dipanggil di awal setiap `generateMetadata` yang menyentuh tenant schema (return `{}`), route sitemap (404), dan page tanpa guard sendiri (`notFound()`). Halaman `akun/*` aman: redirect login terjadi sebelum query tenant.
**Pencegahan:** Setiap `generateMetadata`/page/route handler BARU di bawah `(public)/[tenant]/` yang memanggil `createTenantDb`/`getSettings` WAJIB memanggil `isActiveTenant(slug)` lebih dulu — jangan mengandalkan layout atau `getTenantSeoBase()`.

---

## [2026-10-09] Harga tier hanya tampilan — checkout menagih `price`; DAN arti field harga ternyata salah kaprah
**Masalah:** (1) Anggota melihat `member_price` di halaman produk, tapi invoice ditagih `price`. (2) Saat dibahas, ternyata label/arti field memang beda dari maksud pemilik produk: "Harga Dasar" di kode = harga tamu, padahal maksudnya modal/harga produsen; harga jual sebenarnya = Harga Publik untuk semua orang.
**Root cause:** Aturan harga ditulis DUA kali, terpisah (`resolvePrice()` sisi tampilan vs `resolveProductCartItem()` sisi server yang hanya baca `price`) dan tidak pernah disamakan. Arti field tidak pernah divalidasi ke pemilik bisnis — label "Tdk login / Akun login / Alumni Gontor" dibangun dari asumsi, lalu terbawa ke ~25 file.
**Fix:** Satu fungsi murni `resolveSellingPrice()` (`packages/db/src/helpers/product-price.ts`, juga subpath `@jalajogja/db/product-price` untuk client) dipakai tampilan DAN server; tier pembeli dihitung server dari sesi + keanggotaan (`lib/session-type.server.ts`). Detail: `docs/arsitektur-product.md` § "Model Harga Baru".
**Pencegahan:** (a) Aturan bisnis yang menentukan UANG = satu implementasi, dipakai tampilan dan server. Menambah tier/diskon → ubah `product-price.ts` saja. (b) Sebelum membangun fitur harga/komisi/laporan, konfirmasi ke pemilik bisnis ARTI tiap field dengan contoh angka nyata, jangan menamai field dari asumsi. (c) Field "modal" tidak boleh sampai ke payload publik (card/detail/search) — jangan jadikan "harga asli yang dicoret".

---

## [2026-10-09] Produsen: `normalizePhone` bukan validator; jangan menambah pembatasan akses yang tidak diminta pada alat internal admin
**Masalah:** Security review fitur Produsen menemukan validasi WhatsApp custom tidak efektif: `normalizePhone()` tidak pernah `null` untuk teks non-kosong (teks acak → `+62…`). Di review yang sama saya juga MENYEMBUNYIKAN kontak pemilik yang sudah keluar tenant, tanpa diminta — user menolak: ini alat internal admin untuk menghubungi produsen, rencana yang disetujui adalah data tetap tampil.
**Fix:** server memvalidasi E.164 (`^\+\d{8,15}$`) di `parseCustom`; tautan `wa.me` hanya digit; penyembunyian kontak DITARIK (lencana "Bukan anggota lagi" tetap).
**Pencegahan:** (a) `normalizePhone()` hanya mengubah bentuk — validasi E.164 eksplisit di server. (b) Temuan review yang MENGUBAH perilaku yang sudah disetujui (menyembunyikan data dari admin, dst) harus DITANYAKAN ke user dulu, bukan langsung diterapkan; jelaskan dengan bahasa sederhana (hindari istilah "isolasi"/"disembunyikan" tanpa konteks).

---

## [2026-10-09] Security review pasca-deploy: 3 celah di perubahan sendiri (pengecualian OTP, modal bocor ke payload, harga client)
**Masalah:** Review `1ec09d1`+`43ef926` setelah deploy menemukan: (1) pengecualian OTP "nomor == nomor akun" bisa dipakai penyerang — `phone`/`whatsapp` akun diubah user tanpa verifikasi (`member-contact`, `profile-data`), cukup isi nomor korban; (2) `ProductCardData.price`/`ProductVariationData.price` masih berisi HARGA DASAR (modal) dan dikirim sebagai props ke komponen client (detail produk, popup `/gabung`, carousel/arsip) — tidak tampil di layar tapi terbaca lewat view-source/flight data; (3) `checkoutAction` memakai `unitPrice` snapshot dari client kalau produk/tiket tidak ter-resolve (itemId karangan/variasi nonaktif/dihapus), padahal `addToCartAction` menyimpan harga client apa adanya.
**Root cause:** (1) memperlakukan field self-asserted sebagai bukti kepemilikan (pelajaran sama dengan § 4c keamanan: bukti harus dari sesuatu yang diverifikasi). (2) "tidak ditampilkan di UI" ≠ "tidak ada di payload" — saya membersihkan UI tapi tidak data yang dikirim. (3) fallback "kalau tidak ter-resolve pakai harga snapshot" tidak pernah dipertanyakan.
**Fix:** (1) `resolveCheckoutContact(..., self)` — abaikan record user login (id dari sesi). (2) `toPublicPriceFields()` (`product-price.ts`) dipakai di SEMUA pembangun data produk publik: `price` diganti harga publik efektif. (3) `checkoutAction` menolak item produk/tiket yang tidak ter-resolve / tanpa itemId.
**Pencegahan:** (a) Jangan pernah jadikan field yang bisa diedit user sendiri tanpa verifikasi sebagai dasar pengecualian keamanan. (b) Data sensitif bisnis (modal) harus dibuang di SERVER sebelum jadi props client component, bukan sekadar tidak dirender — cek payload (view-source), bukan cuma layar. (c) Setiap fallback "pakai nilai dari client kalau lookup gagal" pada harga/uang = bug sampai terbukti sebaliknya. (d) Jalankan `jalakarta-security-review` SEBELUM commit, bukan sesudah deploy.
**Belum ditutup (technical debt, sudah ada sebelum perubahan ini):** `checkoutAction` tanpa rate limit dan membalas "Nomor HP ini terdaftar di sistem kami" → bisa dipakai menebak nomor terdaftar (oracle; tiap tebakan yang tidak match membuat invoice). Perlu rate limit per-IP untuk `checkoutAction`/`addToCartAction`. Juga: aturan tiket event `requiresMembership` tidak cek `forum_status`.

---

## [2026-10-09] Gate OTP checkout: client fail-open vs server fail-closed — error tanpa jalan keluar
**Masalah:** Checkout donasi (user login) menampilkan "Nomor HP ini terdaftar di sistem kami — verifikasi OTP diperlukan" tanpa ada kolom OTP untuk diisi — user buntu.
**Root cause:** Gate OTP dibangun asimetris. Client memicu cek via event blur dan menganggap SEMUA kegagalan (503/429/500) sebagai "nomor tidak terdaftar, lanjut"; server `checkoutAction` selalu menuntut OTP kalau nomor match. Nomor yang terisi otomatis dari akun login tidak pernah memicu blur sama sekali.
**Fix:** Server mengabaikan record MILIK user login (id dari sesi) saat mencocokkan nomor — BUKAN "skip kalau nomor == nomor akun" (versi pertama, ditarik setelah security review: phone/whatsapp akun diubah user tanpa verifikasi, jadi bisa diisi nomor korban); `send-otp` mengembalikan `found: true` di error pasca-match; `checkoutAction` mengembalikan `code: "otp_required"` yang membuat form membuka kolom OTP + kirim ulang. Detail: `docs/arsitektur-billing.md` § 16.x.
**Pencegahan:** Kalau server menolak sebuah aksi karena syarat X, client WAJIB punya jalan untuk memenuhi X dari kondisi error apa pun (bukan cuma jalur sukses) — response penolakan server harus membawa kode terstruktur yang dipetakan ke UI, bukan hanya string error. Pemicu UX berbasis event (blur) tidak boleh jadi satu-satunya jalur kalau nilai bisa terisi tanpa event itu (prefill/autofill).

---

## [2026-09-18] Segmen URL `[id]` mentah dipakai langsung di query kolom UUID — crash 500 untuk bot/scanner, bukan 404 bersih
**Masalah:** PM2 error log produksi menunjukkan `invalid input syntax for type uuid: "mogus.id"` dari `/usaha/[id]/page.tsx` — bot/scanner probe path acak (`/{tenant}/usaha/mogus.id`) bikin Postgres throw error mentah, ditangkap sebagai 500 generic error page, bukan 404 yang wajar.
**Root cause:** Segmen URL `id` dari `params` dipakai LANGSUNG di `eq(kolomUuid, id)` tanpa validasi bentuknya dulu — untuk string yang bukan UUID valid, driver Postgres gagal cast ke tipe `uuid` dan throw exception mentah yang tidak ditangkap (tidak ada `error.tsx` boundary khusus di route group `(public)`, sesuai lesson `[2026-08-31]` di bawah).
**Fix:** Helper baru `apps/web/lib/is-uuid.ts` (`isValidUuid()`, regex generik) dipasang di AWAL tiap halaman yang menerima `id` UUID dari URL — `notFound()`/`return {}` langsung kalau tidak valid, sebelum query apa pun. Diterapkan ke 6 halaman: `usaha/[id]`, `pesantren/[id]`, `profesional/[id]`, `anggota/[id]`, `dokumen/view/[id]`, `invoice/[id]` (baik `generateMetadata` maupun komponen halaman utama, masing-masing).
**Pencegahan:** Sama seperti lesson "guard tenant exists" `[2026-08-31]` — kelas bug ini ("segmen URL dipakai mentah tanpa validasi bentuk sebelum masuk query bertipe spesifik") ditemukan di 1 halaman lewat log produksi, TAPI polanya sistemik di semua halaman publik `[tenant]/{modul}/[id]` yang query langsung by UUID. Kalau nambah halaman publik baru dengan pola serupa, WAJIB validasi format `id` (UUID/angka/dll sesuai tipe kolom) di baris pertama sebelum query — jangan asumsikan Postgres error mentah otomatis jadi 404 yang aman.

---

## [2026-09-16] GOWA `/app/logout` menghapus device sepenuhnya, bukan cuma logout sesi — QR reconnect selalu 502 setelahnya
**Masalah:** Admin klik "Putuskan" (disconnect) WhatsApp di settings, lalu coba hubungkan ulang → QR gagal load, `/api/wa/qr` balas 502 terus-menerus. Terjadi di ≥2 tenant (`pc-ikpm-jogjakarta`, `forcreator`), bukan kasus tunggal.
**Root cause:** `disconnectWhatsAppAction`/`deactivateWhatsAppAction` (`settings/actions.ts`) memanggil GOWA `GET /app/logout` dengan asumsi ini cuma logout sesi WA (device tetap terdaftar, tinggal discan ulang). Ternyata di versi GOWA yang jalan sekarang, `/app/logout` **menghapus device_id dari GOWA sepenuhnya** — `/app/devices` tidak lagi mencantumkannya. `/api/wa/qr` (`app/api/wa/qr/route.ts`) langsung panggil `/app/login` tanpa pastikan device masih ada dulu → GOWA balas 404 `DEVICE_NOT_FOUND` → route sengaja diteruskan sebagai 502 ke client (bukan bug terpisah, itu perilaku by-design route ini untuk error GOWA non-2xx).
**Fix:** `/api/wa/qr/route.ts` sekarang `POST /devices` (idempotent — GOWA balas non-200 "already exists" kalau device masih ada, diabaikan) SEBELUM memanggil `/app/login`, meniru pola yang sudah ada di `connectWhatsAppAction`. Device yang terlanjur hilang untuk 2 tenant di atas didaftarkan ulang manual via curl langsung ke GOWA production sebagai mitigasi darurat sebelum fix di-deploy.
**Pencegahan:** Kalau sebuah endpoint API mengasumsikan resource eksternal (device GOWA, dll) "pasti masih ada" setelah alur normal (logout/disconnect), jangan percaya — verifikasi/re-create idempotent di titik pemakaian berikutnya, terutama untuk service pihak ketiga yang perilakunya tidak selalu sama persis dengan dokumentasi/asumsi awal saat integrasi dibangun.

---

## [2026-08-31] Guard "tenant exists" wajib diaudit ke SEMUA titik pemanggilan, bukan cuma yang pernah dilaporkan bug
**Masalah:** Bot/scraper yang probe path acak (`/dist/...`, `/v1/...`) menyebabkan error 500 di catch-all route `[...slug]/page.tsx` (ditemukan dari `pm2 logs` production).
**Root cause:** `resolveSlugKind()` langsung memanggil `createTenantDb()` untuk segmen URL yang ditangkap sebagai `[tenant]` TANPA cek dulu tenant itu genuinely ada — schema yang tidak pernah ada menyebabkan error PostgreSQL "relation does not exist" tembus jadi 500 (tidak ada `error.tsx` boundary di route group `(public)`). Kelas bug ini SUDAH PERNAH difix sebelumnya untuk `generateMetadata` di file lain, tapi fungsi ini kelewat saat itu.
**Fix:** Tambah guard `public.tenants WHERE slug=X AND isActive=true` di awal `resolveSlugKind()`, sebelum `createTenantDb()` dipanggil — pola sama dengan `getPage()`'s `tenant.isActive` check yang sudah ada di file yang sama.
**Pencegahan:** Kalau sebuah kelas bug ("createTenantDb() dipanggil tanpa guard tenant exists dulu") sudah pernah difix di SATU fungsi, jangan asumsikan semua fungsi lain yang juga memanggil `createTenantDb(slug)` dari route publik otomatis aman — audit/grep semua titik pemanggilan serupa (terutama entry point route publik/catch-all baru) untuk pastikan guard yang sama diterapkan konsisten.

---

## [2026-08-26] 3 kesalahan operasional saat setup enkripsi PII + backup production pertama kali
**Masalah:** Setup pertama enkripsi NIK (`MEMBER_PII_ENCRYPTION_KEY`) + backup otomatis Postgres+MinIO ke Google Drive di VPS production.
**Root cause:** (1) Key enkripsi sempat digenerate di mesin lokal lalu ditransfer manual — risiko bocor di transit/riwayat shell lokal. (2) Package `mc` (MinIO Client) collision nama dengan Midnight Commander di `apt` Ubuntu. (3) Default `BACKUP_DIR="/var/backups/jalajogja"` butuh akses root — VPS jalan sebagai user non-root.
**Fix:** Generate key langsung di VPS target (bukan transfer). Install `mc` via download binary langsung dari `dl.min.io`, bukan `apt install mc`. Override `BACKUP_DIR` eksplisit ke path di home directory user non-root di titik pemanggilan (cron entry).
**Pencegahan:** Untuk setup keamanan/backup produksi ke depan — generate secret produksi selalu di mesin target; cek collision nama paket sebelum `apt install` alat CLI yang namanya umum/pendek; jangan asumsikan default path script aman untuk user non-root, override eksplisit di titik pemanggilan.

---

## [2026-08-25] Prosedur wajib sebelum git filter-repo/rewrite history di repo dengan worktree lain
**Masalah:** Perlu membersihkan file `.sql` historis yang ter-track git tanpa perlu, lalu diminta membersihkan riwayat Git sepenuhnya (rewrite history + force-push) karena `.gitignore` saja tidak menghapus blob lama dari histori.
**Root cause / temuan:** `.gitignore` + `git rm --cached` hanya membersihkan working directory pada `git pull` berikutnya — TIDAK mengecilkan `.git` history yang sudah ada. Rewrite history (`git filter-repo`) + force-push adalah kelas operasi berbeda, jauh lebih berisiko (irreversible di sisi origin), dan worktree lain berbagi `.git` yang sama — commit yang di-rewrite bisa jadi ancestor dari branch yang sedang aktif dipakai worktree lain.
**Fix:** Urutan aman: (1) `git ls-files <folder>` dulu sebelum `.gitignore` folder yang diduga cuma referensi lokal — kalau hasilnya tidak kosong, wajib `git rm -r --cached` juga. (2) `git worktree list` dulu sebelum rewrite history apa pun. (3) Cek `git ls-remote --heads origin` — kalau branch belum pernah di-push, rewrite dilakukan di CLONE TERPISAH (bukan in-place), verifikasi hasil, force-push dari clone itu, lalu sinkron balik lokal via `git fetch && git reset --hard origin/main`.
**Pencegahan:** Ikuti urutan di atas untuk operasi serupa ke depan — jangan filter-repo in-place di repo yang dipakai worktree lain, selalu verifikasi origin state sebelum menilai risiko force-push.

---

## [2026-08-15] Metodologi diagnosa "sudah dijurnal" tidak boleh pakai `payments.transactionId` sebagai proxy
**Masalah:** Audit klasifikasi keuangan Toko/Tiket/Donasi menemukan tenant `visikita` punya 92 entri salah rute yang lolos dari audit sebelumnya.
**Root cause:** `payments.transactionId` bukan proxy yang andal untuk "sudah dijurnal" — audit sebelumnya salah percaya kolom ini.
**Fix:** Metodologi diagnosa yang benar adalah match `transactions.description` langsung, bukan `transactionId`.
**Pencegahan:** Untuk audit finansial yang mengandalkan "apakah X sudah diproses Y", jangan percaya kolom yang SEPERTINYA merepresentasikan link itu tanpa verifikasi — cross-check ke data yang benar-benar deterministik.

---

## [2026-08-15] SSH command panjang bisa corrupt karena line-wrap terminal
**Masalah:** Deploy migration batch 15 ke VPS + koreksi data historis production sempat menemukan command SSH yang corrupt.
**Root cause:** Command SSH yang terlalu panjang di-wrap oleh terminal, menyebabkan korupsi saat dieksekusi remote.
**Fix:** Pendekkan command via shell variable, bukan satu baris panjang.
**Pencegahan:** Untuk operasi SSH remote dengan command kompleks/panjang, gunakan shell variable atau script file, bukan satu baris command yang bisa ter-wrap.

---

## [2026-08-14] Daftar kurir eksternal tidak boleh dipercaya dari dokumentasi resmi provider — pakai mekanisme validasi API
**Masalah:** Checkbox setting kurir RajaOngkir hanya menyediakan 10 dari 16 kurir yang genuinely valid untuk akun tenant ini.
**Root cause:** Dokumentasi resmi RajaOngkir soal daftar kurir valid ternyata kontradiktif/tidak lengkap untuk tier akun yang dipakai.
**Fix:** Submit kode kurir yang sengaja salah bersama kandidat lain — respons 422 API RajaOngkir sendiri berisi daftar kode valid. Daftar lengkap 16 kurir sekarang di `docs/arsitektur-addon-ongkir.md`.
**Pencegahan:** Untuk pertanyaan "apakah daftar kita lengkap sesuai penyedia eksternal X" (terutama kalau tergantung tier akun/versi API), jangan percaya dokumentasi pihak ketiga begitu saja — kalau API punya mekanisme validasi (submit kode salah → error berisi daftar valid), itu sumber kebenaran paling otoritatif.

---

## [2026-08-11] Grid Tailwind tanpa `grid-cols` di base breakpoint overflow di mobile
**Masalah:** Beberapa halaman (checkout, agenda event, form admin, dsb) terasa "menjorok ke kiri frame" di viewport mobile.
**Root cause:** `display:grid` tanpa `grid-template-columns` eksplisit di breakpoint aktif (mis. `grid lg:grid-cols-[1fr_360px]` tanpa `grid-cols-*` di base) jatuh ke `grid-auto-columns:auto` bawaan browser — track `auto` menghormati min-content size tiap grid item, jadi konten yang tidak bisa menyusut (teks panjang, `<table>`, elemen fixed-width) memaksa grid track (sering seluruh halaman) lebih lebar dari viewport.
**Fix:** Tambah base `grid-cols-1` eksplisit ke kontainer (`grid grid-cols-1 lg:grid-cols-2`, bukan `grid lg:grid-cols-2` polos). Untuk grid dengan `grid-template-columns` arbitrary asimetris yang sebagian child sudah benar, tambah `min-w-0` langsung di child yang terlewat.
**Pencegahan:** Setiap kali menulis className grid baru dengan `grid-cols-*` yang hanya aktif di breakpoint tertentu, WAJIB sertakan base `grid-cols-1` (atau count sesuai intent mobile). Audit cepat: grep className yang mengandung `(sm|md|lg|xl):grid-cols-` lalu cek apakah ADA `grid-cols-*` tanpa prefix breakpoint di string yang sama. False positive yang harus dikenali: grid yang `display`-nya `flex`/`hidden` di base dan baru jadi `grid` persis di breakpoint yang sama dengan `grid-cols`-nya (pola carousel horizontal-scroll) bukan bug.

---

## [2026-08-05] Field top-level yang jadi sumber unconditional bagi fitur lain tidak boleh disembunyikan per sub-tipe tanpa audit consumer
**Masalah:** Produk tipe "Variasi" (belum pernah disimpan) sama sekali tidak punya cara upload gambar — section "Gambar Produk" disembunyikan total untuk `productType==="variable"`.
**Root cause:** `products.images` (kolom top-level) dipakai sebagai SATU-SATUNYA sumber cover storefront untuk KEDUA tipe produk (`extractCover()`), tapi form editornya menyembunyikan cara mengisi field itu untuk tipe "variable" — produk variasi jadi selamanya tidak bisa punya foto sampul di arsip toko.
**Fix:** Hapus gate `productType==="simple"` pada `<ProductImages>` — field ini sekarang selalu tampil terlepas tipe produk, dengan label diperjelas membedakan dari foto per-varian.
**Pencegahan:** Kalau sebuah field top-level dipakai sebagai sumber oleh fitur lain secara unconditional (tidak peduli sub-tipe), form editornya tidak boleh menyembunyikan field itu untuk sub-tipe manapun tanpa lebih dulu cross-check semua consumer field itu — jangan asumsikan "field ini kan konsepnya untuk tipe X" tanpa verifikasi konsumen aktual.

---

## [2026-08-05] Grep-count string di HTML hasil curl Next.js App Router bisa salah 2-8x lipat
**Masalah:** Verifikasi jumlah elemen kartu (overlay/klasik/list) di halaman arsip post lewat hitung string `curl` HTML sempat menyesatkan — jumlah "list" yang dihitung salah (31 vs seharusnya 26).
**Root cause:** Response Next.js App Router menyisipkan RSC flight-payload di dalam tag `<script>` yang mendupliksi banyak string literal prop mentah (termasuk className) — grep/count string polos pada raw HTML bisa menghasilkan angka 2-8x lipat dari jumlah elemen DOM sesungguhnya.
**Fix:** Buang blok `<script>...</script>` dulu (`re.sub`) sebelum menghitung/mem-parsing HTML hasil curl Next.js App Router.
**Pencegahan:** Setiap kali meng-grep-hitung string di HTML hasil `curl` ke aplikasi Next.js App Router untuk verifikasi (jumlah elemen, className tertentu, dsb), wajib buang `<script>` RSC flight-payload dulu — jangan percaya count mentah pada raw response.

---

## [2026-08-04] Nilai bergantung waktu-sekarang yang dihitung langsung saat render berisiko hydration mismatch
**Masalah:** React error #418 (hydration text mismatch) di halaman invoice publik meski VPS sudah pakai fix ICU/CLDR sebelumnya.
**Root cause:** `NewsHeader`'s `formatGregorianDate()` memanggil `new Date()` langsung saat render (bukan di effect) — SSR dan hydration client adalah dua momen waktu berbeda, berisiko mismatch teks kalau keduanya melewati batas tengah malam WIB.
**Fix:** Nilai tanggal yang bergantung waktu-sekarang diubah dari dihitung langsung saat render menjadi `useState(null)` diisi via `useEffect` post-mount — render pertama SSR dan client sama-sama kosong, nol kemungkinan mismatch.
**Pencegahan:** Untuk nilai yang bergantung waktu-sekarang atau API browser (`new Date()` tanpa anchor eksplisit) yang dipakai langsung saat render komponen (bukan lewat prop dari server), jangan hitung langsung saat render pertama — selalu defer ke `useEffect`.

---

## [2026-08-03] Custom combobox tidak boleh panggil onChange ke parent di setiap keystroke
**Masalah:** Tombol wizard "Simpan & Lanjutkan" di `/akun/lengkapi` sering tidak bisa diklik meski semua field (termasuk Profesi/Tempat Lahir via combobox) sudah terisi.
**Root cause:** `ProfessionCombobox` dan `RegencyCombobox` memanggil `onChange` ke parent di SETIAP keystroke (bukan hanya saat user benar-benar memilih item) — begitu user klik ulang field yang sudah terisi lalu mengetik apa pun, value di parent langsung di-null-kan sebelum ada pilihan baru, tanpa mekanisme pemulihan kalau user klik keluar tanpa memilih ulang.
**Fix:** Decouple "pilihan tersimpan" dari "draft sedang diketik" via flag `isEditing` lokal — `onChange` ke parent HANYA dipanggil saat user benar-benar memilih item dari dropdown atau klik tombol clear eksplisit.
**Pencegahan:** Untuk semua custom search/combobox yang punya konsep "sudah dipilih sebelumnya", jangan panggil `onChange`/callback ke parent di handler `onChange` input (tiap keystroke) — hanya panggil saat ada aksi eksplisit (pilih item / klik clear). (Perluasan dari lesson "blur vs click race condition".)

---

## [2026-08-03] Toggle admin yang menggate seluruh fitur bisa terlihat seperti "data hilang"
**Masalah:** Peserta event hasil invoice manual admin dilaporkan "hilang" dari tab Peserta di halaman admin maupun publik, meski data di database benar dan sudah klik "Sinkronkan Peserta Event" berkali-kali.
**Root cause:** Toggle admin "Tampilkan daftar peserta" (`showAttendeeList`) default `false` untuk event baru — kalau `false`, tab "Peserta" (dan query datanya) tidak dirender sama sekali, bukan cuma datanya kosong.
**Fix:** Tidak perlu perbaikan kode — solusinya nyalakan toggle di halaman edit event.
**Pencegahan:** Kalau sebuah fitur dilaporkan "kosong padahal data ada", jangan langsung asumsikan bug caching/query — cek dulu apakah ada TOGGLE ADMIN yang menggate seluruh fitur itu (grep nama komponen, cek default value untuk record baru) sebelum menelusuri cache/revalidate/query. Verifikasi klaim "sudah difix" pihak lain selalu terhadap bukti konkret (query SQL langsung/curl bypass-cache), bukan argumen semata.

---

## [2026-07-31] Instruksi ambigu soal "syarat vs gerbang" untuk data sequence historis — default ke interpretasi yang tidak mengarang nilai
**Masalah:** Instruksi user "member baru harus aktif dgn parameter memiliki nomor id sesuai standard..." awalnya ditafsirkan sebagai "generate nomor kalau kosong" — implementasi sempat di-commit dengan interpretasi ini, padahal untuk data historis (sequence pendaftaran riil) ini mengarang nilai yang tidak mencerminkan kapan orang itu sungguh-sungguh bergabung.
**Root cause:** Kalimat ambigu antara dua makna berlawanan: (a) "nomor ID adalah syarat yang harus dipenuhi (isi/generate kalau kosong)" vs (b) "nomor ID adalah gerbang yang harus SUDAH terpenuhi sebelumnya (jangan generate, tetap pending kalau kosong)".
**Fix:** Revert total — import/admin-add tidak pernah generate nomor keanggotaan; status "active" hanya kalau baris SUDAH punya nomor (dari Excel/DB), selain itu tetap "pending". Auto-generate hanya sah dipanggil dari alur join real-time (`/gabung`) di mana "urutan berikutnya" memang benar secara harfiah.
**Pencegahan:** Kalau instruksi user berisi frasa ambigu antara "syarat yang harus dipenuhi (isi kalau kosong)" vs "gerbang yang harus sudah terpenuhi (jangan isi, tolak/tunda)" — terutama untuk data terkait URUTAN/SEQUENCE historis — jangan langsung pilih interpretasi paling proaktif (generate/isi otomatis). Interpretasi yang mempertahankan integritas data historis lebih aman sebagai default; kalau ragu, tanya eksplisit dulu sebelum menulis+commit.

## [2026-07-17] Kata "desain 1" / "nanti kita bikin X lain" selalu sinyal untuk bikin registry, bukan hardcode tunggal
**Masalah:** User minta "design lain di card setting bisa dihapus saja" + "grid ketika desktop, list ketika mobile" — dibaca sebagai "hapus SELURUH setting, hardcode langsung di kode", padahal maksudnya menghapus SEBAGIAN pilihan sambil tetap mempertahankan setting-nya (direstruktur jadi "Desain 1", "Desain 2", dst).
**Root cause:** Frasa "desain 1 ... nanti kita mau bikin desain lain" secara eksplisit mengimplikasikan akan ada Desain 2/3 (butuh registry, bukan nilai tunggal), dan kata "setiap" di "tapi setiap desain grid sifatnya begini" adalah kuantor untuk SEMUA desain masa depan.
**Fix:** Restrukturisasi jadi registry bernomor (list of IDs + dispatcher), pola yang sudah dipakai di Header/Footer/Hero/Strip Modul.
**Pencegahan:** Kalau instruksi user menyebut "desain 1", "nanti kita bikin X lain", atau pola serupa yang mengimplikasikan "ini yang pertama dari beberapa" — itu selalu sinyal registry bernomor, bukan hardcode tunggal. Kalau ragu antara "hapus fitur total" vs "restrukturisasi", tanya ulang eksplisit sebelum menghapus kode — terutama kalau fitur itu baru saja selesai dibangun di sesi yang sama.

---

## [2026-07-16] Anotasi tipe eksplisit yang lebih lebar dari literal object menghilangkan exhaustiveness checking switch
**Masalah:** `switch(id)` di resolver TypeScript tidak bisa membuktikan exhaustive, menghasilkan error "Function lacks ending return statement" meski semua case sudah ditulis.
**Root cause:** Deklarasi `FUNFACT_CATALOG: Record<string, {label: string}>` (anotasi tipe eksplisit) membuat `keyof` dari tipe itu jadi `string` polos, bukan union literal key spesifik.
**Fix:** Hapus anotasi tipe eksplisit, pakai `as const` — biarkan TypeScript infer literal union type dari object literal.
**Pencegahan:** Kalau butuh `keyof typeof X` menghasilkan union literal untuk exhaustiveness checking di switch, jangan kasih anotasi tipe eksplisit yang lebih lebar (`Record<string,...>`) — biarkan inferensi TypeScript jalan natural, pakai `as const` kalau perlu memaksa literal types.

---

## [2026-07-16] "Tidak return" di middleware tidak menjamin fall-through ke kode yang dimaksud
**Masalah:** Implementasi menulis "kalau kondisi X true, jangan return, biarkan jatuh ke guard di bagian bawah fungsi" — asumsi salah karena ada blok kode lain di antaranya, menghasilkan 404 di semua link terkait.
**Root cause:** Antara titik itu dan guard yang dimaksud, masih ada blok kode lain dalam kondisional pembungkus yang sama — tanpa `return` eksplisit, eksekusi jatuh ke blok yang salah.
**Fix:** `return` eksplisit dengan response yang sesuai, guard yang dibutuhkan diduplikasi langsung di cabang itu.
**Pencegahan:** Dalam fungsi middleware/handler panjang dengan banyak `if` bersarang, jangan pernah mengandalkan "tidak return = otomatis lanjut ke kode yang saya maksud" — trace ulang eksplisit kode di antara titik saat ini dan titik tujuan. Kalau tujuannya lewati semua kode lain di blok ini, satu-satunya cara benar adalah `return` eksplisit.

---

## [2026-07-16] Date object di raw `sql` template lolos tsc+build, crash cuma saat runtime
**Masalah:** `sql\`... >= ${startOfMonth}\`` crash di driver `postgres.js` saat binding parameter, meski `tsc --noEmit` dan `next build` lolos sepenuhnya.
**Root cause:** TypeScript tidak tahu isi raw `sql` template adalah SQL yang dikirim ke driver — error hanya muncul saat query benar-benar dieksekusi. (Bug kedua di sesi sama: `bun add --filter=@jalajogja/web recharts` salah menaruh dependency di ROOT package.json, lolos build lokal karena hoisting, gagal di VPS.)
**Fix:** `${startOfMonth.toISOString()}` — string, bukan Date, di raw `sql` template. Dependency dipindah ke `apps/web/package.json`.
**Pencegahan:** `gte()`/`lte()` (typed drizzle API) aman menerima `Date` mentah, tapi begitu Date diselipkan ke raw `sql\`...\`` template, wajib `.toISOString()` dulu. Verifikasi lokasi dependency setelah `bun add --filter=`, jangan asumsikan otomatis benar di workspace yang tepat.

---

## [2026-07-15] Audit bug sibling file wajib dilakukan segera setelah fix pertama, bukan menunggu laporan terpisah
**Masalah:** Halaman `/akun/mitra/produk*` dikira "belum digarap" — ternyata sudah diimplementasi tapi crash 500 di 3 file karena bug header-forwarding yang persis sama dengan yang sudah difix sebelumnya di file tetangganya.
**Root cause:** 3 file meneruskan seluruh incoming `Headers` (termasuk header hop-by-hop terlarang) ke internal fetch — bug yang sudah pernah ditemukan+difix di file lain tapi tidak ikut disebar ke file serupa.
**Fix:** Ganti ke `{ headers: { cookie: hdrs.get("cookie") ?? "" } }` di semua file yang terkena.
**Pencegahan:** Kalau sebuah fitur punya beberapa halaman/route serupa (sibling files), fix bug di satu file wajib dicek juga di file lain berpola identik — grep pola bug ke seluruh folder terkait begitu satu instance ditemukan, jangan tunggu laporan terpisah per file.

---

## [2026-07-15] Helper yang mengklaim mencegah bug custom-domain sendiri tidak pernah mengecek status custom domain
**Masalah:** Link invoice via WA selalu `jalakarta.com/{slug}/...`, padahal tenant sudah punya custom domain aktif.
**Root cause:** `waAppUrl(slug, path)` punya komentar eksplisit "jangan hardcode custom domain", tapi implementasinya pure synchronous function yang tidak pernah query status custom domain — komentar peringatan tanpa implementasi aktual.
**Fix:** Ubah jadi `async`, query `public.tenants` untuk `customDomain`+`customDomainStatus`, fallback + try/catch supaya notifikasi tidak pernah gagal terkirim gara-gara lookup error.
**Pencegahan:** Setiap helper yang membangun URL publik tenant wajib benar-benar mengimplementasikan pengecekan yang diklaim komentarnya — komentar peringatan tanpa implementasi adalah tanda bahaya. Audit helper URL builder lain yang mungkin kena kelas bug sama.

---

## [2026-07-15] Guard status harus diulang setelah lock, client harus refresh setelah mutasi — pola berulang ke-4
**Masalah:** Customer bisa submit bukti pembayaran dua kali untuk invoice yang sama, admin melihat dua bukti transfer padahal transfer sekali.
**Root cause:** Server — `submitPaymentProofAction` insert tanpa cek status `waiting_verification` dan tanpa lock; client — halaman invoice publik tidak pernah `router.refresh()` setelah submit sukses, tombol tetap terlihat bisa diklik.
**Fix:** Transaction + `SELECT ... FOR UPDATE` + guard status diulang setelah lock; tambah `router.refresh()` di branch sukses.
**Pencegahan:** Pola ke-4 di project ini (payment confirm, cart checkout, event registration, payment proof) — setiap aksi customer-facing yang bisa dipicu ulang dan punya efek permanen wajib dua lapis: server (transaction + lock + guard diulang) dan client (`router.refresh()` setelah mutasi sukses).

---

## [2026-07-14] `href="../"` mengikuti matematika RFC 3986, bukan intuisi "naik satu level"
**Masalah:** Tombol "Kembali ke Dashboard" di beberapa halaman `/akun/*` mengarah ke homepage tenant, bukan halaman induk yang dimaksud.
**Root cause:** "Direktori" dari sebuah URL adalah semua segmen KECUALI yang terakhir, lalu `../` naik satu level lagi dari direktori itu — akibatnya `../` dari path 2-segmen selalu mendarat di root domain.
**Fix:** Ganti semua `href="../"` dengan path eksplisit (`${baseUrl}/akun`, dst).
**Pencegahan:** Jangan pernah pakai `href="../"` atau `href="./"` untuk tombol navigasi "kembali" — matematikanya gampang salah dan sulit di-review sekilas. Selalu bangun path eksplisit dari `baseUrl` + path absolut.

---

## [2026-07-14] Guard "sudah ada sebelumnya" harus diulang di dalam transaction setelah lock, bukan cuma sebelum
**Masalah:** `registerForEventAction` sudah punya guard "sudah terdaftar", tapi dicek SEBELUM transaction lock diperoleh — dua request nyaris bersamaan lolos, menghasilkan 2 registrasi (dan 2 invoice untuk tiket berbayar).
**Root cause:** SELECT guard di luar transaction hanya early-exit UX, bukan jaminan korektnes — request konkuren bisa sama-sama lolos sebelum salah satu insert selesai.
**Fix:** Ulangi cek yang sama di dalam transaction, tepat setelah lock `FOR UPDATE` diperoleh.
**Pencegahan:** Pola berulang 3x di project ini (payment confirm, cart checkout, event registration) — setiap aksi yang insert row unik-per-identitas dan punya guard "sudah ada" wajib mengulang guard itu di dalam transaction setelah lock diperoleh.

---

## [2026-07-14] Dua invoice mirip belum tentu race condition — cek selisih waktu dulu
**Masalah:** 2 invoice terbentuk untuk pelanggan+tiket event yang sama, WA notifikasi ikut terkirim 2x.
**Root cause:** Dua kelas bug berbeda: race condition tanpa lock (klik ganda/retry, `await` banyak antara SELECT cart dan DELETE cart) DAN re-attempt user yang genuinely checkout ulang berjarak 16 menit dengan cart session baru (bukan race condition).
**Fix:** Transaction + `SELECT ... FOR UPDATE` mengunci baris cart, plus cek DI DALAM transaction apakah sudah ada invoice pending untuk tiket yang sama dengan identity yang cocok (memberId/profileId/phone/email) sebelum buat invoice baru.
**Pencegahan:** Jangan asumsikan "2 invoice mirip" = race condition — selalu cek `created_at` kedua record. Selisih milidetik/detik → race condition (butuh lock). Selisih menit/jam → kemungkinan besar re-attempt user (butuh deteksi duplikat berbasis identity, bukan locking). Dua kelas bug ini butuh fix berbeda.

---

## [2026-07-13] Field yang ada di form self-service tidak otomatis ikut ditambahkan ke form admin
**Masalah:** Form admin `members/new` dan `members/[id]/edit` tidak punya field PC IKPM sama sekali — hanya bisa diisi lewat self-service `/akun/lengkapi`, jadi selamanya kosong kalau admin yang input.
**Root cause:** Dua form (`step1-identity.tsx` untuk admin, `akun/lengkapi/page.tsx` untuk self-service) punya struktur field mirip tapi dikembangkan terpisah, tidak saling sinkron otomatis.
**Fix:** Tambahkan field yang sama ke form admin + prop data referensi yang dibutuhkan.
**Pencegahan:** Kalau sebuah field ada di self-service dan juga masuk akal diisi admin, wajib cek apakah form admin punya field yang sama — dua form ini mudah drift karena dikembangkan terpisah. Audit ini harus jadi langkah rutin tiap kali menambah field baru ke salah satu form.

---

## [2026-07-13] Tombol submit yang disabled tanpa indikator visual terlihat seperti bug
**Masalah:** Dilaporkan sebagai "tombol tidak muncul" — sebenarnya tombol selalu dirender tapi disabled (opacity rendah) kalau field wajib kosong, dan 4 dari 6 field wajib tidak punya tanda asterisk merah.
**Root cause:** User tidak tahu field mana yang wajib karena tidak ada indikator visual, tombol tetap redup tanpa penjelasan.
**Fix:** Tambah prop `required` pada helper field lokal untuk render asterisk merah.
**Pencegahan:** Di semua form aplikasi — kalau sebuah field diperiksa di kondisi `disabled={... || !field}` pada tombol submit, field itu wajib punya indikator visual (asterisk merah) di labelnya.

---

## [2026-07-12] Field Tiptap JSON jangan pernah di-slice mentah untuk keperluan di luar renderer resmi
**Masalah:** `generateMetadata` halaman event publik men-`slice()` field Tiptap JSON langsung — meta description dan `og:description` jadi string JSON mentah di search engine/social share.
**Root cause:** Kolom `description` berisi Tiptap JSON, bukan plain text — pola bug sama persis dengan lesson lama soal `renderBody`, kali ini muncul di jalur SEO.
**Fix:** `tiptapToPlainText()` — ekstraksi plain text rekursif dari Tiptap JSON, dipakai sebagai fallback description hanya kalau field SEO khusus (`metaDesc`) kosong.
**Pencegahan:** Field yang diisi lewat Tiptap editor jangan pernah di-`slice()` atau dipakai mentah untuk keperluan apa pun di luar Tiptap renderer resminya — termasuk SEO, notifikasi, preview, meta tag. Kalau menambah halaman single baru, cek dulu apakah `generateMetadata` sudah pakai field SEO khusus.

---

## [2026-07] Better Auth CSRF menolak origin custom domain baru dengan pesan error menyesatkan
**Masalah:** Login berhasil di domain sendiri dan 1 custom domain lama, tapi gagal di custom domain baru dengan pesan "Email atau password salah" meski kredensial benar.
**Root cause:** Better Auth mencocokkan `Origin` request terhadap `baseURL` env dan `BETTER_AUTH_TRUSTED_ORIGINS` — domain baru yang belum terdaftar di keduanya ditolak sebagai CSRF, tapi client hanya expose pesan generik.
**Fix:** Intercept POST di route handler Better Auth — cek apakah `Origin` adalah custom domain aktif di DB, kalau ya spoof header `origin`/`referer` ke `BETTER_AUTH_URL` sebelum diteruskan ke handler asli (aman karena cookie sesi ditentukan dari header `Host`, bukan `Origin`).
**Pencegahan:** Kalau ada auth library dengan origin-check berbasis whitelist statis sementara aplikasi harus mendukung custom domain dinamis, jangan andalkan menambah whitelist manual per domain — intercept & normalisasi origin di server, verifikasi terhadap status "custom domain aktif" di DB.

---

## [2026-07] Chicken-and-egg: tenant baru butuh setup dari konteks yang lebih tinggi, bukan dari dalam dirinya sendiri
**Masalah:** Tenant baru dibuat platform admin tidak punya siapa pun yang bisa login ke dashboardnya — untuk masuk butuh record di `tenant.users`, tapi untuk membuat record itu harus sudah bisa masuk dulu.
**Root cause:** Alur buat-tenant hanya insert schema + `public.tenants`, tidak membuat user apa pun.
**Fix:** `createFirstOwnerAction` yang berjalan dari konteks PLATFORM ADMIN — insert langsung ke 3 tabel sekaligus (Better Auth user, `public.members`, `tenant_{slug}.users` role=owner) dalam satu alur atomic dengan rollback.
**Pencegahan:** Untuk fitur baru dengan konsep "setup pertama kali butuh sesuatu yang belum ada", jangan serahkan setup itu ke konteks yang justru butuh setup itu selesai dulu — beri jalur setup dari konteks yang lebih tinggi/sudah punya akses.

---

## [2026-07] `router.push()` setelah login/logout bisa menyajikan redirect/cache basi di aplikasi multi-domain
**Masalah:** Setelah login admin platform, `router.push("/platform/dashboard")` bisa kena `next.config.ts redirects()` yang cocok tidak sengaja, atau menyajikan cached response basi.
**Root cause:** `router.push()` adalah client-side navigation yang tidak selalu memicu evaluasi ulang server-side (redirects, cache) yang seharusnya jalan dari nol setelah operasi yang mengubah sesi.
**Fix:** Pakai `window.location.href = dest` (bukan `router.push`) setelah operasi yang membuat atau menghancurkan sesi.
**Pencegahan:** Setelah login atau logout di semua permukaan (platform admin, tenant admin, front-end publik), navigasi wajib pakai `window.location.href`, tidak pernah `router.push()`.

---

## [2026-07] Regex lookahead exclude-slug pakai `$` gagal kalau path punya segmen setelahnya
**Masalah:** `platform.jalakarta.com/platform/login` ter-redirect salah ke `/app/platform/dashboard` — "platform" dianggap slug tenant valid padahal seharusnya dikecualikan.
**Root cause:** `next.config.ts` pakai `TENANT_SLUG = "(?!platform$)..."` — path-to-regexp menguji pattern ini terhadap string path PENUH (`"platform/dashboard"`), bukan per-segmen, jadi `platform$` hanya cocok kalau "platform" adalah akhir string total.
**Fix:** Ganti semua term lookahead dari `nama$` menjadi `nama(?:/|$)` — cocok baik di batas segmen maupun akhir string.
**Pencegahan:** Setiap kali menulis lookahead regex untuk mengecualikan satu SEGMEN dari path multi-level, jangan pakai `$` polos — `$` hanya cocok di akhir string total, bukan akhir segmen.

---

## [2026-07] Register flow tidak atomic menyisakan orphan Better Auth account kalau insert app-level gagal
**Masalah:** `POST /api/akun/register` (dan variannya) memanggil `auth.api.signUpEmail()` lalu baru insert ke `profiles`/`members`/`contacts` — kalau operasi setelahnya gagal, akun sudah terbentuk di Better Auth tapi tidak ada padanannya di tabel aplikasi. User bisa login tapi identity lookup return null, redirect loop tanpa jalan keluar.
**Root cause:** Tidak ada rollback antara `signUpEmail()` sukses dan insert app-level yang mengikutinya.
**Fix:** `cleanupAuthUser(authUserId)` — hapus `public."user"` kalau app-level insert gagal, dibungkus try/catch di sekitar setiap insert app-level setelah `signUpEmail`.
**Pencegahan:** Setiap alur yang memanggil `auth.api.signUpEmail()` wajib membungkus operasi DB app-level sesudahnya dengan try/catch + rollback (`cleanupAuthUser`).

---

## [2026-07] Cookie signing double-encode kalau `encodeURIComponent` manual dipakai di atas `response.cookies.set()`
**Masalah:** `signCookieValue` di endpoint login-via-OTP custom membangun `${value}.${signature}` dengan `encodeURIComponent` manual, lalu menulis lewat `response.cookies.set()` — verifikasi signature selalu gagal.
**Root cause:** `response.cookies.set()` (Next.js / @edge-runtime/cookies) SELALU memanggil `encodeURIComponent` sendiri sebelum menulis header Set-Cookie — pre-encode manual di atasnya menghasilkan double-encode (`+` → `%2B` → `%252B`), signature memanjang, `verifySignature` selalu return null.
**Fix:** Jangan pre-encode nilai sebelum diserahkan ke `.cookies.set()`.
**Pencegahan:** `encodeURIComponent` manual hanya sah dipakai kalau menulis cookie lewat `headers.append("set-cookie", ...)` RAW. Kalau menulis lewat `.cookies.set()`, jangan pernah pre-encode — API itu sudah encode otomatis.

## [2026-07-31] Auto-link identitas berdasarkan kecocokan email tanpa verifikasi adalah celah identity-takeover
**Masalah:** Kode dari agen lain di `lib/akun-identity.ts` menambahkan blok "auto-link" yang mencocokkan email session user terhadap `contacts.email` member manapun yang belum diklaim, lalu diam-diam menulis `betterAuthUserId = userId` tanpa verifikasi email apa pun.
**Root cause:** Better Auth di project ini tidak punya email verification aktif, dan endpoint register publik tidak cek `members`/`contacts.email` sebelum mendaftarkan — siapa pun bisa daftar akun dengan email siapa saja (tanpa dibuktikan kepemilikannya) lalu otomatis "claim" identitas member yang emailnya kebetulan cocok.
**Fix:** Blok auto-link dihapus total, revert ke lookup `betterAuthUserId` murni.
**Pencegahan:** Jangan pernah auto-link/auto-claim sebuah identitas berdasarkan kecocokan field yang diinput sendiri oleh user (email, nomor HP, dll) tanpa proses verifikasi kepemilikan (OTP, magic link) — terutama di sistem tanpa email verification aktif secara default. Kalau menemukan komponen yang melanggar pattern yang sudah terdokumentasi wajib (mis. `onMouseDown` preventDefault untuk custom dropdown blur-close), grep juga komponen kembaran hasil copy-paste — kalau kembarannya juga melanggar, catat eksplisit sebagai debt terpisah, jangan dibiarkan tanpa jejak.

---

## [2026-08-01] Field UI yang terlihat fungsional belum tentu genuinely dikoneksikan ke logic
**Masalah:** Field "Nama Akun (Linimasa)" di editor section Instagram seharusnya jadi acuan akun yang terhubung, tapi ternyata cuma label kosmetik — foto yang ditarik selalu dari akun OAuth terakhir connect, tidak pernah divalidasi terhadap apa yang diketik admin.
**Root cause:** Sejak rilis OAuth pertama, field `accountName` terlihat fungsional (nama jelas, lokasi masuk akal) tapi tidak pernah genuinely dikoneksikan ke logic resolusi feed.
**Fix:** Nilai field dibawa lintas redirect OAuth (HMAC-signed di `state` param), dibandingkan case-insensitive terhadap username hasil OAuth sebelum token disimpan.
**Pencegahan:** Sebuah field UI yang terlihat jelas namanya/lokasinya belum tentu benar-benar dipakai untuk keperluan yang namanya implikasikan — verifikasi wiring aktual di kode. Kalau user menegur bahwa penjelasan kita salah, jangan membela penjelasan lama — cek ulang kode dari nol dengan asumsi penjelasan sebelumnya salah, dan kalau perbaikannya punya lebih dari satu interpretasi, tanya eksplisit lewat opsi konkret.

---

## [2026-07-30] Section dengan mock data/fallback dummy yang bisa terlihat publik adalah red flag otomatis
**Masalah:** Fitur "Section Directory" yang diklaim agen lain "selesai dengan sempurna" punya 2 bug fatal: fallback mock data (nama usaha/dokter/pesantren fiktif) tercampur tanpa penanda dengan data asli, dan nol tenant scoping — query ke tabel `public.member_*` tanpa `JOIN tenant_memberships`, kebocoran data lintas-tenant.
**Root cause:** Parameter fungsi bernama `tenantClient` memberi kesan palsu bahwa scoping sudah terjadi, padahal tidak ada filter tenant sama sekali di query-nya.
**Fix:** Mock data dihapus total, query ditulis ulang pakai `INNER JOIN tenantMemberships` scoped ke tenant, hardcode nama tenant diganti dinamis.
**Pencegahan:** Frasa "fallback mock data" di laporan manapun adalah red flag otomatis yang harus memicu pemeriksaan apakah data palsu itu genuinely bisa terlihat pengunjung publik. Setiap resolver baru yang query tabel `public.member_*` wajib dicek eksplisit apakah sudah `JOIN tenant_memberships` — jangan asumsikan dari nama parameter bahwa scoping sudah terjadi.

---

## [2026-07-30] "User marah soal agen ngarang data" berarti hapus SEMUA data pengganti, termasuk yang dibuat sesi sendiri
**Masalah:** User marah karena section Instagram "ngarang data" — bukan cuma mock data dari agen sebelumnya, tapi juga fallback "sementara" yang dibuat sendiri oleh sesi ini di sesi sebelumnya dengan niat berbeda.
**Root cause:** User tidak membedakan "data palsu dari agen lain" vs "data palsu dari sesi sendiri" — keduanya sama-sama melanggar maksud asli fitur.
**Fix:** Section dibongkar total, diganti OAuth Graph API sungguhan.
**Pencegahan:** Kalau user marah soal "agen ngarang data", treat itu sebagai instruksi untuk menghilangkan SEMUA bentuk data pengganti/dummy dari fitur itu, termasuk yang sesi ini sendiri pernah buat. Jangan defensif/parsial saat memperbaiki keluhan seperti ini. Riset ke dokumentasi API pihak ketiga yang jarang dipakai wajib pakai web search sungguhan, bukan diasumsikan dari training data yang berpotensi basi.

---

## [2026-07-30] Task audit-bug bukan lisensi menambah keputusan desain baru yang tidak diminta
**Masalah:** Saat mengaudit bug (autoplay, duplikat iframe), ditambahkan juga cap tinggi `max-h-[500px]` pada gambar hero dengan alasan "cegah foto ekstrem mendominasi visual" — user menegur keras karena ini bukan bug fix, murni keputusan desain baru yang tidak diminta.
**Root cause:** `width:100%; height:auto; max-height:Npx` pada elemen `<img>` membuat browser mengorbankan WIDTH demi menjaga rasio asli begitu max-height mengikat (CSS 2.1 §10.4) — bukan cuma memotong tinggi, gambar jadi lebih sempit dari frame dekoratifnya.
**Fix:** Revert total ke `w-full h-auto` polos.
**Pencegahan:** Task audit-bug bukan lisensi menambah keputusan desain/UX baru yang tidak diminta, bahkan kalau niatnya baik. Kalau menemukan potensi masalah UX di luar scope yang diminta, laporkan/tanyakan dulu ke user — jangan langsung eksekusi.

---

## [2026-07-30] Autoplay iframe video butuh mute eksplisit; duplikasi DOM mobile/desktop tidak aman untuk embed berat
**Masalah:** (1) `youtubeAutoplay=true` selalu gagal diam-diam — browser modern memblokir autoplay iframe bersuara tanpa user gesture, kode tidak pernah kirim `mute=1`. (2) iframe YouTube ter-mount 2× bersamaan (pola render mobile+desktop sekaligus, `display` di-toggle CSS) — video ter-load dobel.
**Root cause:** (1) Tidak membedakan "mulai sendiri via config" (harus mute paksa) dari "user klik tombol Putar" (boleh bersuara). (2) `display:none` tidak menghentikan iframe content/network activity — pola duplikasi render aman untuk konten ringan tapi tidak untuk embed berat.
**Fix:** Mute paksa untuk autoplay otomatis. Untuk media berat, satu render dengan posisi diatur via CSS Grid `order`, bukan duplikasi DOM.
**Pencegahan:** Jangan samakan `mute` otomatis dengan `autoplay` — dua konsep berbeda. Untuk embed berat (iframe, video), gunakan satu render + reposisi CSS, bukan duplikasi DOM mobile/desktop.

---

## [2026-07-29] Grid kolom sama rata + `mx-auto` tidak menjamin true center untuk elemen lebar variabel
**Masalah:** Nav menu di header "Pill" tidak benar-benar center, menempel ke kanan begitu nav punya beberapa item menu.
**Root cause:** `grid-cols-3` membagi header jadi 3 kolom sama rata; nav dengan `mx-auto` cuma ter-center di dalam kolom tengahnya sendiri (1/3 lebar header) — begitu lebar konten nav > 1/3 lebar header, `mx-auto` resolve ke 0 dan nav jatuh rata-kiri.
**Fix:** `grid-cols-[1fr_auto_1fr]` — kolom tengah `auto` mengikuti lebar konten nav, kedua kolom `1fr` menyerap sisa ruang sama rata.
**Pencegahan:** Untuk pola "logo kiri, nav tengah (lebar variabel), aksi kanan", pakai grid `[1fr auto 1fr]`, bukan `grid-cols-N` dengan kolom sama rata.

---

## [2026-07-28] Bug `access.userId` vs `access.tenantUser.id` bisa menular ke banyak fungsi bertetangga bertahun-tahun tanpa terdeteksi
**Masalah:** Tombol "Konfirmasi Lunas" di Catat Pemasukan selalu gagal sejak file dibuat (berbulan-bulan) — `confirmPaymentAction` menulis `access.userId` (nanoid) ke kolom UUID, tertangkap try/catch jadi pesan error generik.
**Root cause:** Bug persis pola yang sudah didokumentasikan sebagai lesson lama ("UUID vs nanoid"), sudah benar di fungsi tetangga di file yang sama, tapi tidak pernah di-grep ke fungsi lain — audit menemukan 5 titik lain dengan bug identik di file yang sama (disbursement actions, journal action), seluruh alur konfirmasi pemasukan/pengeluaran/jurnal manual rusak sejak modul dibuat.
**Fix:** Keenam titik diganti `access.tenantUser.id` (UUID asli).
**Pencegahan:** Kalau menemukan bug `access.userId` vs `access.tenantUser.id` di satu fungsi, wajib grep SELURUH file yang sama untuk pola serupa — bug ini terbukti bisa menular ke banyak fungsi bertetangga tanpa terdeteksi bertahun-tahun, bahkan setelah polanya sudah didokumentasikan sebagai lesson. Jangan cukup fix 1 titik yang dilaporkan lalu berhenti.

---

## [2026-07-28] Draft rencana lama bukan sumber kebenaran final; React.cache() hanya dedup argumen primitif
**Masalah:** (1) `React.cache()` di sekitar `resolveSlugKind()` tidak pernah dedup meski dipanggil 2×. (2) Draft rencana lama mengusulkan exclude `robots.txt`/`sitemap.xml` dari matcher middleware — kalau dieksekusi literal akan mematikan rewrite custom domain yang baru saja difix di sesi lain yang berjalan paralel.
**Root cause:** (1) `React.cache()` membandingkan argumen non-primitif secara REFERENCE, bukan deep-equality — array `segments` dari 2 titik `await params` berbeda adalah reference berbeda meski isinya identik. (2) Kode bisa berubah sejak rencana ditulis, terutama kalau ada sesi/agen lain paralel.
**Fix:** (1) Ubah signature fungsi menerima `joinedSegments: string` (di-`.join("/")` sebelum masuk cache) — string dibanding by value. (2) Cek dulu premis draft masih valid sebelum eksekusi literal.
**Pencegahan:** `React.cache()` hanya dedup benar untuk argumen primitif — argumen array/object harus diserialisasi jadi string dulu. Sebelum mengeksekusi draft rencana lama secara literal, cek dulu apakah premisnya masih valid.

---

## [2026-07-28] Metadata Route convention Next.js (robots/manifest/favicon) di-anchor ke root — build sukses bukan bukti route terdaftar
**Masalah:** Memindah `app/robots.ts` ke nested `app/(public)/[tenant]/robots.ts` lolos `tsc`+`next build` tanpa error, tapi menghasilkan NOL route terdaftar.
**Root cause:** Regex pencocokan Next.js untuk `robots`/`manifest`/`favicon.ico` di-anchor dengan `^` — hanya match kalau file ada persis di root `app/` (beda dari `sitemap`/`icon`/`opengraph-image` yang boleh nested). Bug kedua (metodologi verifikasi): test curl dengan Host-header spoofed menunjukkan 200 + konten benar, padahal middleware's internal fetch gagal silent karena `APP_INTERNAL_URL` tidak diset — request jatuh ke file root yang kebetulan isinya identik.
**Fix:** Pakai Route Handler manual (`route.ts`) di folder literal `robots.txt` — tidak terikat regex Metadata Route convention.
**Pencegahan:** Klaim kompatibilitas Next.js Metadata Route convention wajib diverifikasi empiris (cek `app-paths-manifest.json` atau curl langsung, bukan cuma percaya build sukses). Simulasi custom domain via Host-header-spoof wajib disertai `APP_INTERNAL_URL` yang benar dan pengecekan header `x-middleware-rewrite` — status 200 + isi "kelihatan benar" bisa false-positive.

---

## [2026-07-28] Guard validasi field wajib diperiksa di SEMUA jalur input, bukan cuma yang disebut user
**Masalah:** Field `graduationYear` bisa diisi "99" (bukan "1999") lewat beberapa jalur input yang masing-masing tidak divalidasi — auto-join Marhalah gagal diam-diam.
**Root cause:** 3 dari 4 titik input nol/kurang validasi range: form self-service pakai atribut HTML5 `min`/`max` yang dekoratif (submit lewat `fetch()` custom), form admin wizard mengandalkan validasi native HTML5 yang gampang di-bypass, endpoint PATCH partial-update juga nol validasi.
**Fix:** Guard eksplisit (required + range) ditambahkan di ketiga titik SERVER-SIDE.
**Pencegahan:** Kalau diminta tambah guard/validasi untuk sebuah field, jangan cuma tambah di satu tempat yang disebut user — audit semua titik input (form self-service, form admin, endpoint API, importer bulk) untuk field yang sama, field seperti ini nyaris selalu punya beberapa jalur masuk independen yang masing-masing butuh guard server-side sendiri.

---

## [2026-07-27] Kelas bug bundling RSC hanya ketangkap dengan menjalankan lewat Next.js dev server sungguhan, bukan `bun run` standalone
**Masalah:** Fitur import WordPress crash di production dengan "Class extends value undefined is not a constructor" — padahal POC standalone via `bun run` sudah "terbukti aman" menjalankan fungsi yang sama.
**Root cause:** Modul server mengimpor definisi Node extension custom yang punya `addNodeView() { return ReactNodeViewRenderer(...) }` — import `ReactNodeViewRenderer` dari `@tiptap/react` (paket browser-only) ada di level modul, tetap tereksekusi begitu file di-import untuk keperluan apa pun. Next.js/Turbopack menerapkan aturan bundling RSC ketat yang tidak ada di runtime Bun/Node biasa.
**Fix:** Buat duplikasi schema-only (tanpa `addNodeView()`/import `@tiptap/react`) untuk dipakai modul server.
**Pencegahan:** Verifikasi "kode berhasil dijalankan via `bun run`/Node langsung" tidak pernah cukup untuk kode yang akan dipakai di Server Component/Server Action/Client Component Next.js — terutama kalau kode itu mengimpor package pihak ketiga yang biasa dipakai di konteks browser-only. Bug bundling-level jenis ini hanya ketangkap dengan benar-benar menjalankan lewat Next.js dev server dan mengakses halaman yang memicunya.

---

## [2026-07-27] Meng-copy pola/konstanta "karena sama persis" tidak berarti polanya sendiri sudah benar
**Masalah:** Gambar landscape dipotong paksa jadi kotak 1:1 — konstanta `PATH_PRIORITY` loncat langsung dari variant `large` ke variant KOTAK tanpa mempertimbangkan `medium`/`thumbnail` (rasio aspek sama) sebagai fallback antara. Bug sistemik di 3 file duplikat konstanta yang sama.
**Root cause:** File ketiga (importer WordPress) meng-copy pola dari file pertama "karena sama persis" tanpa mempertanyakan urutannya — konsisten dengan yang lama, termasuk konsisten salahnya.
**Fix:** Urutan diperbaiki jadi `["large","medium","thumbnail","square-large","square","profile","original"]` di ketiga file.
**Pencegahan:** Kalau meng-copy sebuah pola/konstanta ke file baru dengan alasan "sama persis dengan yang existing", itu tidak berarti pola itu sendiri sudah benar — tetap pertanyakan apakah logic aslinya benar, jangan asumsikan "sudah dipakai di tempat lain jadi pasti sudah teruji".

---

## [2026-07-28] Route sibling dengan dynamic-segment berbeda nama hanya ketangkap dev server, bukan production build
**Masalah:** Route baru `post/[category]/[slug]/page.tsx` gagal start dengan error "cannot use different slug names for the same dynamic path" — tapi `next build` (production) tidak menangkap konflik ini sama sekali, sukses dan mencantumkan kedua route di listing.
**Root cause:** Next.js App Router mewajibkan satu nama dynamic segment yang sama di kedalaman yang sama untuk semua route sibling — hanya dev server (Turbopack) yang menangkapnya saat start.
**Fix:** Rename folder jadi `post/[slug]/[postSlug]/page.tsx`.
**Pencegahan:** Kalau menambah route baru yang berbagi parent folder dengan route dynamic-segment yang sudah ada, wajib restart dev server (bukan cukup `next build`) untuk memverifikasi tidak ada konflik penamaan dynamic segment.

---

## [2026-07-28] Fitur export untuk skema yang sudah punya importer harus diverifikasi via round-trip, bukan structural parse
**Masalah:** Draf pertama WXR exporter cuma emit 1 dari 2 key Yoast yang dibutuhkan untuk merekonstruksi `posts.robots="noindex,nofollow"` — hasil export, saat di-import ulang, lossy (cuma jadi "noindex").
**Root cause:** Importer (`mapYoastSeo()`) membaca 2 key Yoast terpisah untuk merekonstruksi nilai compound — ketahuan cuma dari menjalankan hasil export balik lewat importer sendiri dan membandingkan field-per-field.
**Fix:** Tambah key kedua yang hilang saat kondisi compound terpenuhi.
**Pencegahan:** Kalau membangun fitur export untuk skema yang sudah punya importer (arah kebalikan), verifikasi paling kuat adalah menjalankan file hasil export balik lewat importer yang sudah ada dan membandingkan field-per-field dengan data asal — bukan cuma "structural parse OK".

---

## [2026-07-27] Node.js URL API punya perilaku IPv6 tidak intuitif yang mudah lolos validator SSRF
**Masalah:** Modul validasi SSRF (`assertSafeExternalUrl`) salah menolak/meloloskan URL dengan IPv6.
**Root cause:** `url.hostname` mempertahankan tanda kurung untuk IPv6 literal (`"[::1]"`) yang tidak dipahami `dns.lookup()`; `new URL("http://[::ffff:127.0.0.1]/")` menormalisasi notasi dotted-quad IPv4-mapped IPv6 jadi hex groups murni sebelum kode sempat melihat string aslinya.
**Fix:** `url.hostname.replace(/^\[|\]$/g, "")` sebelum `dns.lookup()`; deteksi prefix IPv4-mapped dilakukan secara numerik dari grup 16-bit yang sudah di-expand, bukan dari karakter titik di string.
**Pencegahan:** Validator IP/URL berbasis `URL`/`dns` Node.js wajib ditest dengan IPv6 literal (biasa dan IPv4-mapped) untuk KEDUA arah (harus lolos dan harus tertolak) — test hanya kasus "harus tertolak" tidak akan menangkap bug yang tertolak untuk alasan salah.

## [2026-05] `resolveIdentity` di checkout harus terima session, bukan hanya phone/email lookup
**Masalah:** Di `checkoutAction`, `resolveIdentity` dipanggil hanya dengan `phone`/`email` tanpa data session — dua user berbeda dengan nomor HP yang sama menyebabkan invoice ter-assign ke user yang salah.
**Root cause:** Identity resolution mengandalkan lookup by phone/email sebagai satu-satunya sumber, padahal user yang sedang login (session) adalah sumber identitas yang lebih akurat dan harus menang.
**Fix:** Panggil `const session = await auth.api.getSession(...)` di awal `checkoutAction`, kirim `betterAuthUserId: session?.user?.id` ke `resolveIdentity`. Session selalu menang atas lookup HP/email.
**Pencegahan:** Setiap server action yang membuat/mengaitkan transaksi dengan user wajib cek session terlebih dahulu sebelum fallback ke lookup by phone/email.

---

## [2026-05] Bug `ProfessionCombobox` kosong karena API response tidak di-wrap seperti diasumsikan
**Masalah:** `ProfessionCombobox` di `/akun/lengkapi` sempat selalu kosong.
**Root cause:** API `/api/ref/professions` return plain array, tapi kode baca `.data` (undefined).
**Fix:** `Array.isArray(profData) ? profData : (profData.data ?? [])`.
**Pencegahan:** Selalu verifikasi struktur response API sebelum akses `.data` — jangan asumsikan semua API mem-wrap dalam `{ data: [...] }`.

---

## [2026-05] Drizzle `count()`/`sum()` kehilangan type-safety dalam `Promise.all` destructuring
**Masalah:** `count()` dari drizzle-orm menyebabkan TypeScript error saat dipakai dengan `Promise.all` destructuring; `sum()` pada kolom nullable mengembalikan `null` kalau semua row null.
**Root cause:** Helper `count()` drizzle tidak mem-preserve tipe dengan baik dalam context destructuring; `sum()` SQL agregat me-return `null` bukan `0` saat kosong; `Promise.all([...])` dengan destructuring array kehilangan urutan/tipe inferensi di TypeScript.
**Fix:** Gunakan `sql<number>\`count(*)\`` (bukan `count()`), `sql<string>\`coalesce(sum(...),0)\`` untuk aggregate nullable (parse ke `Number()` saat display — return PostgreSQL aggregate selalu string), dan sequential `await` (bukan `Promise.all` destructuring) untuk multi-query yang butuh type-safety.
**Pencegahan:** Berlaku di semua query count/sum di seluruh aplikasi — jangan pakai `count()`/`sum()` drizzle langsung untuk hasil yang akan dipakai lebih lanjut di TypeScript.

---

## [2026-05] Dua error Server/Client Component Next.js App Router yang sering muncul saat split SC↔CC
**Masalah:** (1) `Functions are not valid as a child of Client Components`. (2) `Event handlers cannot be passed to Client Component props`.
**Root cause:** (1) Mengirim fungsi (render prop) sebagai `children` dari Server Component ke Client Component — fungsi tidak serializable lintas SC→CC boundary. (2) Event handler (`onChange`, `onClick`, dll) ditulis langsung di elemen dalam SC.
**Fix:** (1) Kirim data serializable (array/object) sebagai prop, render grid/list di dalam CC. (2) Ekstrak elemen interaktif ke CC terpisah — jangan jadikan seluruh page client hanya karena satu `<select onChange>`.
**Pencegahan:** SC hanya boleh fetch data + pass data (bukan fungsi) ke CC; setiap elemen yang butuh event handler wajib ada di dalam file dengan `"use client"`.

## [2026-07-26] Ringkasan eksekusi dari agent/sesi lain wajib diverifikasi ke kode, bahkan kalau klaim "tsc 0 error" benar
**Masalah:** Agent lain mengklaim fitur editor baru (block "Baca Juga", embed YouTube/Instagram) selesai + `tsc --noEmit` 0 error. Setelah diverifikasi: bug data-breaking (URL path-mode mentah tanpa strip prefix tenant, rusak di custom domain), race condition loader Instagram, dan 2 klaim yang ternyata tidak ada implementasinya sama sekali.
**Root cause:** Ringkasan eksekusi dari agent/sesi lain dipercaya berdasarkan narasi, bukan diverifikasi ke kode aktual.
**Fix:** Bug diperbaiki; klaim yang salah dikoreksi/diabaikan setelah verifikasi.
**Pencegahan:** Ringkasan eksekusi dari agent/sesi lain — termasuk klaim "tsc 0 error" — tidak boleh dipercaya sebagai bukti "tidak ada bug". `tsc` cuma menangkap type error, bukan bug logic, race condition runtime, atau "klaim fitur yang ternyata tidak terhubung ke mana pun". Setiap klaim spesifik ("X sudah di-update", "Y terintegrasi ke Z") wajib diverifikasi dengan membaca file yang disebut dan grep pemakaiannya.

---

## [2026-07-26] Bug: baris "duplicate" ikut membuat member baru ganda karena gate logic tidak menutup semua skenario
**Masalah:** Baris import yang seharusnya SKIP (member sudah jadi anggota tenant ini) malah ikut membuat `contacts`+`addresses`+`members` baru identik setiap kali file yang sama di-import ulang.
**Root cause:** `ImportRowPreview.linkOnly` hanya `true` untuk satu dari tiga skenario match member — `commitImportAction` menggate insert dengan `if (!preview.linkOnly)`, kondisi ini salah bernilai `true` juga untuk skenario "duplicate".
**Fix:** Gate diubah jadi `if (!preview.existingMemberId)` — hanya insert kalau benar-benar tidak ada member existing yang cocok.
**Pencegahan:** Kalau sebuah alur punya lebih dari 2 skenario status, jangan gate logic pakai satu boolean yang cuma membedakan satu pasang skenario — gate langsung dari sumber kebenaran paling primitif (ID existing, null/tidak-null), bukan dari flag turunan yang cuma valid sebagian kasus. Bug kelas ini tidak akan tertangkap tsc/build.

---

## [2026-07-25] Bug tampilan combobox: ID tersimpan tapi display name tidak di-SELECT untuk re-render
**Masalah:** Field kabupaten tempat lahir di form edit anggota tampak kosong lagi setiap form dibuka ulang, padahal sudah dipilih dan disimpan.
**Root cause:** Data tersimpan benar — bug ada di jalur baca/tampilan. `RegencyCombobox` butuh `value` (ID) DAN `displayName` untuk menampilkan pilihan awal, tapi query edit page hanya SELECT ID.
**Fix:** Tambah `refRegencies.name` ke SELECT query edit page, teruskan sampai ke state komponen combobox.
**Pencegahan:** Kalau combobox/autocomplete butuh menampilkan pilihan awal dari data server, field display-name-nya harus di-select eksplisit di server DAN diteruskan ke state komponen — ID saja tidak cukup. Kalau laporan bug "data tidak tersimpan" untuk field combobox, cek dulu apakah datanya benar-benar hilang di DB sebelum menyimpulkan bug di jalur tulis.

---

## [2026-07-25] Guard "generate field kalau kosong" yang dikunci di satu jalur mutasi tidak otomatis berlaku di jalur lain
**Masalah:** `updateMemberAction` (edit admin) tidak pernah men-generate No. Anggota meski admin baru mengisi Tanggal Lahir untuk member yang belum punya nomor.
**Root cause:** Pola "generate No. Anggota begitu Tanggal Lahir pertama kali diketahui" sudah dikunci di `PATCH /api/akun/member-data` (self-service) — tapi `updateMemberAction` (jalur admin, file berbeda) tidak pernah punya guard yang sama.
**Fix:** `updateMemberAction` sekarang SELECT `memberNumber` existing dulu; kalau null, generate dari `data.birthDate` sebelum update.
**Pencegahan:** Pola guard yang dikunci di satu jalur mutasi tidak otomatis berlaku di jalur mutasi lain untuk entitas yang sama. Kalau sebuah field punya banyak titik mutasi (create-admin, edit-admin, self-service, import massal), audit semua titik satu per satu — jangan asumsikan satu fix menutup seluruh kelas masalah.

---

## [2026-07-25] Merge-patch bocor field non-skema karena iterasi berdasarkan `incoming`, bukan `existing`
**Masalah:** Baris import yang match member existing selalu gagal commit dengan `SQL syntax error at or near "where"` — ditemukan dari testing sungguhan.
**Root cause:** `fillEmpty()` iterasi `for (const key in incoming)` — objek `incoming` (`preview.member` apa adanya) punya field `fullName` yang bukan bagian skema `MemberFieldPatch`; `existing["fullName"]` jadi `undefined` → dianggap kosong → masuk patch → Drizzle buang key tak dikenal skema → SQL `SET` kosong → syntax error.
**Fix:** Bangun objek `incomingMember` eksplisit tanpa `fullName`; hardening `fillEmpty()` — iterasi diubah jadi `for (const key in existing)` supaya field ekstra di `incoming` otomatis diabaikan.
**Pencegahan:** Kalau dua fungsi (preview vs commit) sama-sama memanggil helper dengan parameter yang seharusnya identik bentuknya, verifikasi keduanya benar-benar membangun parameter dengan cara yang sama. Untuk helper yang membandingkan "existing" vs "incoming" field-per-field, selalu iterasi berdasarkan key dari `existing` (sumber kebenaran skema), bukan dari `incoming`.

---

## [2026-07-25] Reversal keputusan arsitektur yang sudah dikunci wajib dikonfirmasi eksplisit, tidak diam-diam diubah
**Masalah:** `activateForumMembershipIfApplicable()` menganggap SIAPA PUN yang bayar item syarat iuran forum sebagai niat gabung — donasi organik lewat `/campaign/{slug}` (nol niat gabung) bisa tak sengaja mengaktifkan keanggotaan.
**Root cause:** Keputusan Fase D sebelumnya secara eksplisit "reuse billing universal tanpa menandai invoice" — benar untuk kasus itu, tapi tidak cukup membedakan niat gabung dari donasi biasa.
**Fix:** Penanda `for_gabung_registration` dipropagasi end-to-end dari link `/gabung` → cart → invoice item; `activateForumMembershipIfApplicable` wajib cek flag ini, bukan cuma cocok itemId.
**Pencegahan:** Kalau instruksi/perbaikan tampak membalik keputusan arsitektur yang sudah eksplisit dikunci di sesi sebelumnya, jangan diam-diam ubah — konfirmasi dulu via pertanyaan eksplisit yang menyebutkan ini reversal, baru eksekusi setelah dikonfirmasi.

---

## [2026-07-25] Template import yang "generik" tapi masih anchor ke satu sumber data eksternal belum genuinely schema-first
**Masalah:** Template import yang baru dipivot jadi "generik untuk semua tenant" masih menyusun kolom dari isi Excel sumber (kurang 4 kolom, tambah 1) — kolom "Forbis ID" (nama internal satu forum tertentu) tetap ada di template yang diklaim generik.
**Root cause:** Instruksi "buat sesuai struktur kita, bukan struktur eksternal" dijalankan setengah hati — tetap anchor ke sumber data eksternal (reshuffle kolom) alih-alih audit skema penuh dari nol.
**Fix:** Baca ulang seluruh schema terkait disilangkan dengan field eligibility keanggotaan generik, susun ulang kolom template murni dari situ. "Forbis ID" → "Nomor Keanggotaan" (generik).
**Pencegahan:** Kalau diminta membuat sesuatu "sesuai struktur kita, bukan struktur X", verifikasi: apakah hasil akhirnya bisa ditelusuri balik ke SATU sumber spesifik (satu forum/file/tenant)? Kalau ya, itu tanda belum genuinely schema-first — ulangi dari audit skema penuh.

---

## [2026-07-24] Kolom enum dengan CHECK constraint DB manual butuh sinkronisasi terpisah dari Drizzle schema
**Masalah:** Menambah kategori profesi baru "Kreatif" hanya di `lib/professional-types.ts` + Drizzle schema enum tidak cukup — insert tetap ditolak database.
**Root cause:** Kolom punya CHECK constraint PostgreSQL sungguhan (dibuat via DDL inline manual saat migration, bukan `pgEnum`) — dua tempat terpisah yang harus disinkronkan manual.
**Fix:** Update Drizzle schema enum + migration baru `DROP`+`ADD CONSTRAINT` untuk CHECK constraint. Nama constraint diverifikasi via `psql \d`, bukan ditebak.
**Pencegahan:** Kalau kolom `text(...,{enum:[...]})` punya "kembaran" konseptual di file konstanta terpisah, keduanya wajib diupdate bersamaan — dan kalau kolom dibuat via migration SQL manual, kemungkinan besar ada CHECK constraint DB yang juga perlu di-ALTER terpisah. `tsc` tidak pernah menangkap CHECK constraint DB yang ketinggalan — verifikasi manual via `\d` wajib jadi bagian proses.

---

## [2026-07-23] `displayPhone()` adalah fungsi terminal — jangan diproses ulang untuk membangun link
**Masalah:** Link `wa.me` rusak total di production — 4 titik membangun link dengan `.replace(/\D/g,"")` pada nilai yang sudah melewati `displayPhone()` (`+6281234567890` → `081234567890` → stripped, hilang kode negara). Juga ditemukan 3 implementasi `normalizePhone`-like yang saling kompetitif.
**Root cause:** `displayPhone()` diperlakukan sebagai nilai yang bisa diproses ulang, padahal hasilnya sudah dilokalkan untuk tampilan (kehilangan info yang dibutuhkan link).
**Fix:** Helper baru `toWaDigits()` sebagai satu-satunya cara membangun digit `wa.me`/GOWA. Migration backfill pakai `COALESCE(normalize(...), original)`, bukan assign langsung.
**Pencegahan:** `displayPhone()` hasilnya hanya untuk ditampilkan sebagai teks — begitu lewat fungsi ini, jangan proses ulang untuk keperluan lain (link, kalkulasi), selalu turunkan dari nilai E.164 asli. Untuk migration SQL yang menormalisasi kolom `NOT NULL` massal, wajib `COALESCE(fungsi_normalize(...), nilai_asli)` karena fungsi normalize bisa return NULL.

---

## [2026-07-22] Payment ditolak/dibatalkan tetap kelihatan seperti pemasukan kalau tidak difilter status
**Masalah:** User khawatir payment yang ditolak masih ikut kehitung sebagai pemasukan.
**Root cause:** Bukan bug data — `/finance/pemasukan` menampilkan semua status (termasuk rejected/cancelled) tanpa filter default, nominal selalu hijau tanpa mempedulikan status.
**Fix:** Filter default exclude `rejected`/`cancelled`; nominal baris itu jadi abu-abu+dicoret.
**Pencegahan:** Untuk pertanyaan finansial yang menyangkut uang sungguhan, verifikasi ke data sungguhan dulu. Query deteksi "duplikat pembayaran" harus bandingkan SUM aktual terhadap nilai yang seharusnya (total + kode unik), bukan cuma `COUNT(*) > 1` — sistem ini sengaja mendukung pembayaran dicicil, "lebih dari 1 payment lunas" bukan sinyal bug dengan sendirinya.

---

## [2026-07-22] Wrapper component yang destructuring manual field config bisa diam-diam menjatuhkan field baru
**Masalah:** User pilih "Landscape" di editor Galeri Foto tapi foto tetap kotak di front-end.
**Root cause:** `<Gallery>` melakukan `const { layout, columns } = { ...DEFAULT, ...config }` — hanya menarik `layout`+`columns` manual, `aspectRatio` tidak ikut diteruskan meski valid secara type.
**Fix:** Tambah `aspectRatio` ke destructuring + teruskan sebagai prop.
**Pencegahan:** Kalau komponen wrapper menerima `config` dan meneruskan sebagian field via destructuring manual (bukan spread utuh), setiap field baru di tipe config wajib dicek juga di wrapper. `tsc` tidak menangkap ini — hanya ketahuan lewat testing visual.

---

## [2026-07-22] Memperluas standar ke section baru butuh identifikasi perilaku default ASLI-nya dulu
**Masalah:** Memperluas field `titleAlign` ke section Galeri/Statistik hampir didefault ke `"left"` mengikuti section lain — padahal Galeri/Statistik sebelumnya selalu hardcode `text-center`.
**Root cause:** Default baru yang dipaksa `"left"` akan membuat section existing yang sudah dikonfigurasi admin tiba-tiba lompat dari center ke kiri — regresi visual yang tidak tertangkap tsc/build.
**Fix:** Default runtime `d.titleAlign ?? "center"` khusus section yang perilaku aslinya selalu center.
**Pencegahan:** Saat memperluas standar ke section baru yang pernah punya default berbeda dari acuan awal, identifikasi dulu perilaku asli section itu sebelum field baru ditambahkan — jadikan default runtime DAN default eksplisit di konstanta. Kelas regresi visual ini paling gampang lolos audit tsc/build.

---

## [2026-07-22] Nama class CSS yang kebetulan sama dengan class global tidak berarti instruksi untuk menimpanya
**Masalah:** User memberi spesifikasi CSS untuk tombol dengan nama class `.btn-ghost` — project sudah punya `.btn-ghost` sistem-wide (Public Button System) dengan visual total berbeda.
**Root cause:** Risiko menimpa definisi class global yang dipakai luas hanya karena user memberi spesifikasi dengan nama yang kebetulan sama.
**Fix:** Dibuat komponen React berdiri sendiri, bukan menimpa class global.
**Pencegahan:** Kalau user memberi CSS/spesifikasi eksternal dengan nama class yang kebetulan sama dengan class yang sudah dipakai luas, jangan asumsikan itu instruksi menimpa definisi lama — cek dulu apakah keduanya menjelaskan visual yang sama. Kalau beda, buat implementasi terpisah.

---

## [2026-07-22] Root cause bug scroll/state sering ada di komponen tetangga, bukan di komponen yang menampilkan gejalanya
**Masalah:** Navigasi lightbox galeri menyebabkan scroll jump ke atas, padahal kode navigasi internal lightbox sudah benar (`router.replace(..., {scroll:false})`).
**Root cause:** Root cause sesungguhnya di titik berbeda — thumbnail grid memakai anchor HTML polos (`<a href>`), bukan `next/link`, sehingga navigasi native browser tidak bisa dipasang `scroll:false`.
**Fix:** Ganti `<a>` → `<Link href={...} scroll={false}>`.
**Pencegahan:** Kalau ada laporan "navigasi X di dalam Y menyebabkan scroll jump/state hilang", cek juga titik pembuka/pemicu di luar komponen yang dicurigai — root cause sering ada di komponen tetangga yang menghubungkan dua state.

---

## [2026-07-21] Deploy: pisahkan command build dari restart, selalu verifikasi sebelum lanjut
**Masalah:** `bun run build` dan `pm2 restart --update-env` tereksekusi menyatu tanpa jeda — build belum selesai tapi restart tetap jalan terhadap `.next/` lama/tidak lengkap, menyebabkan crash-loop.
**Root cause:** Instruksi deploy menggabungkan command build dan restart tanpa penekanan "tunggu sampai selesai dulu".
**Fix:** Jalankan build sendirian, tunggu selesai, verifikasi file target ada dengan timestamp baru, baru restart.
**Pencegahan:** Untuk instruksi deploy, selalu minta command build terpisah dari restart (jangan digabung tanpa penekanan tunggu), dan selalu sertakan langkah verifikasi (cek file target, restart counter stabil, curl response) sebagai bagian instruksi.

---

## [2026-07-21] Lookup "cari row di tabel helper dulu, baru cari entitas pemilik di query terpisah" bisa gagal kalau baris pertama bukan milik entitas yang dicari
**Masalah:** `api/akun/register/route.ts` mengecek duplikat email/HP dengan query terpisah (`contacts.findFirst` lalu `members.findFirst`) — kalau contact yang ketemu adalah baris usaha/profesional/pesantren (bukan yang tertaut ke members), pengecekan "sudah terdaftar" gagal total.
**Root cause:** Pola dua-query terpisah — kalau baris pertama yang match bukan milik entitas yang dicari, hasil kedua jadi `undefined` padahal seharusnya ketemu. Bug yang sama sebelumnya juga ditemukan di lookup-member donasi.
**Fix:** Ganti jadi satu query JOIN (`members INNER JOIN contacts WHERE contacts.email = X OR contacts.phone = Y`).
**Pencegahan:** Begitu kelas bug ini ditemukan sekali, wajib langsung grep pola yang sama (`{helperTable}.findFirst` diikuti `eq({entitas}.{fk}, hasil_pencarian_pertama)`) di seluruh codebase — pola yang sama besar kemungkinan di-copy-paste ke kebutuhan serupa lain.

## [2026-06] Jangan reflex pakai Redis untuk kebutuhan TTL/rate-limit sederhana — PostgreSQL sudah cukup
**Masalah:** Ada dorongan menambah Redis untuk sistem OTP hanya karena asosiasi umum "OTP = TTL = butuh Redis".
**Root cause:** Asumsi keliru bahwa TTL/sekali-pakai/rate-limit selalu butuh in-memory store terpisah, padahal untuk skala traffic proyek ini PostgreSQL sudah cukup: TTL via kolom `expires_at` + filter `WHERE expires_at > NOW()`; sekali pakai via kolom `used_at` (NULL=belum, non-NULL=sudah); rate limit via `COUNT WHERE created_at > NOW() - INTERVAL '1 hour'`.
**Fix:** Tabel `public.otp_tokens` biasa, tanpa dependency tambahan.
**Pencegahan:** Redis (atau in-memory store lain) hanya diperlukan kalau operasi TTL/rate-limit sungguh-sungguh dipanggil jutaan kali per hari (high-traffic genuinely terbukti, bukan diasumsikan). Untuk fitur baru dengan kebutuhan skala kecil-menengah, defaultkan ke kolom timestamp PostgreSQL yang sudah dipakai sebelum mengusulkan infrastruktur tambahan.

---

## [2026-05] Route group Next.js `(dashboard)`/`(public)` tidak mengubah URL — path yang sama di keduanya bentrok
**Masalah:** Dev server gagal start dengan error "You cannot have two parallel pages that resolve to the same path" saat menambah halaman publik baru.
**Root cause:** Route group Next.js App Router (`(namafolder)`) murni organisasi filesystem — tidak pernah muncul di URL. `(dashboard)/[tenant]/akun/page.tsx` dan `(public)/[tenant]/akun/page.tsx` sama-sama resolve ke `/{tenant}/akun`.
**Fix:** Rename salah satu (dashboard admin `/akun` → `/accounts`, dst).
**Pencegahan:** Sebelum menambah halaman baru di `(public)` atau `(dashboard)`, selalu cek dulu apakah path yang sama sudah dipakai di sisi lain. Gunakan nama folder berbeda untuk halaman admin vs publik yang konsepnya serupa (produk vs toko, event vs agenda, donasi vs campaign) — update juga `nav-menu.ts` setiap kali rename terjadi.

---

## [2026-04] Kolom timestamp konfirmasi eksplisit (signed_at/confirmed_at/approved_at/paid_at) tidak boleh punya DEFAULT
**Masalah:** Slot tanda tangan baru di `letter_signatures` langsung tampil "✓ TTD" begitu di-assign officer, padahal belum ada yang benar-benar menandatangani.
**Root cause:** Kolom `signed_at` di DDL tenant lama punya `DEFAULT now()` (sisa versi sebelum refactor) — setiap INSERT baru otomatis mendapat `signed_at = NOW()` tanpa aksi TTD sungguhan. Gejala pasti: `signed_at = created_at` persis sama.
**Fix:** `ALTER TABLE ... ALTER COLUMN signed_at DROP DEFAULT` per tenant terdampak, lalu reset baris yang ter-auto-sign.
**Pencegahan:** Kolom apa pun yang merepresentasikan konfirmasi eksplisit user (`signed_at`, `confirmed_at`, `approved_at`, `paid_at`, dll di modul manapun) tidak boleh punya `DEFAULT` di DDL — harus selalu NULL saat row dibuat, diisi eksplisit hanya saat event konfirmasi genuinely terjadi. Kalau menemukan bug "status langsung true padahal belum ada aksi user", cek dulu apakah `created_at === kolom_timestamp_terkait`.

---

## [2026-04] Tiga kebiasaan modul baru: toggle tanpa konsumen, Drizzle notNull vs DDL, nama fitur menentukan validasi
**Masalah:** Saat membangun modul Event, ditemukan 3 pola kesalahan berulang: (1) toggle UI ditambahkan sebelum consumer-nya diimplementasikan (`showAttendeeList` sempat tampil padahal belum ada efeknya di halaman publik); (2) DDL `NOT NULL` tanpa `.notNull()` yang cocok di Drizzle schema membuat TypeScript type lebih lebar dari realita; (3) fitur "Sertifikat Kehadiran" nyaris divalidasi untuk status `confirmed` padahal namanya menyiratkan hanya untuk `attended`.
**Root cause:** Ketidaksesuaian antara apa yang ditawarkan UI/nama fitur vs apa yang benar-benar diimplementasikan/divalidasi di baliknya.
**Fix:** Toggle baru hanya ditambahkan setelah consumer-nya ada; DDL `NOT NULL` selalu dipasangkan `.notNull()` di baris Drizzle yang sama; validasi backend disesuaikan ketat dengan semantik nama fitur di UI.
**Pencegahan:** Jangan expose toggle boolean di form admin sebelum ada consumer yang benar-benar membaca nilainya. Setiap menulis DDL `NOT NULL`, langsung tambahkan `.notNull()` di baris Drizzle yang sama. Kalau nama fitur di UI menyiratkan kondisi spesifik, validasi backend harus secermat itu — kalau ragu, pilih validasi yang lebih ketat.

## [2026-07-21] Tabel helper yang direferensi banyak entitas — JOIN dari sisi entitas target, jangan cari row helper dulu
**Masalah:** Fitur "Phone First" tetap tidak menemukan nama untuk nomor HP yang terkonfirmasi benar milik member terdaftar.
**Root cause:** `lookup-member` mencari contact dulu (`contacts.findFirst` tanpa `orderBy`, tidak deterministik), baru cari member via `contactId` itu. Nomor HP yang sama bisa muncul di beberapa baris `contacts` berbeda, masing-masing terhubung ke entitas sendiri-sendiri (`members`, `member_businesses`, `member_professionals`) — kalau `findFirst()` mengembalikan baris yang bukan yang terhubung ke `members`, pencarian gagal meski orangnya terdaftar.
**Fix:** Ganti jadi JOIN langsung `members INNER JOIN contacts ON contacts.id = members.contactId WHERE contacts.phone/whatsapp = X`.
**Pencegahan:** Kapan pun ada tabel helper yang direferensi oleh lebih dari satu entitas berbeda, mencari row di tabel helper dulu baru mencari entitas yang mereferensikannya adalah pola salah kalau nilai yang dicari bisa muncul di banyak baris helper untuk entitas berbeda. Selalu JOIN dari sisi entitas target ke tabel helper. Begitu pola ini ditemukan sekali, wajib grep pola yang sama di seluruh codebase — kemungkinan di-copy-paste ke tempat lain.

---

## [2026-07-21] Cek `res.ok` sebelum parse body sebagai kesimpulan bisnis — jangan samakan "gagal" dengan "negatif"
**Masalah:** Fitur "Phone First" (lookup otomatis isi nama dari nomor HP) tidak mengisi nama meski nomor terdaftar dan API terbukti benar via curl.
**Root cause:** Caller memanggil endpoint lalu langsung `res.json()` tanpa cek `res.ok`. Endpoint punya rate limit — response 429 `{error:...}` tetap ter-parse, field yang diharapkan jadi `undefined` (falsy) → diperlakukan sama persis dengan "tidak ditemukan".
**Fix:** Tambah `if (!res.ok) return;` sebelum `res.json()` di setiap caller.
**Pencegahan:** Setiap `fetch()` ke API yang responsnya dipakai untuk kesimpulan bisnis (found/not-found, valid/invalid) wajib cek `res.ok` sebelum parse body sebagai data sukses — kalau tidak, body error ikut ter-parse dan field yang diharapkan selalu falsy, gampang salah disimpulkan sebagai "negatif" alih-alih "gagal". Audit endpoint lain dengan rate-limit guard untuk pola sama.

---

## [2026-07-21] 3 gotcha deploy: bun install setelah pull dependency baru, quoting env var App Password, pm2 env bukan cara verifikasi env Next.js
**Masalah:** Setup SMTP platform pertama kali di VPS menemukan 3 gotcha operasional.
**Root cause/temuan:** (1) `git pull` menarik `package.json` yang berubah tapi tidak otomatis install paket baru — `bun install` root wajib sebelum build. (2) Google App Password berspasi kosmetik tapi env var dengan karakter khusus butuh SATU pasang quote membungkus seluruh value (`SMTP_FROM="Nama <email>"`, bukan quote parsial). (3) `pm2 env <id>` hanya menampilkan env yang PM2 sendiri suntikkan — tidak mencakup `.env.local` yang dibaca Next.js sendiri via `@next/env`.
**Fix:** `bun install` root sebelum build kalau ada dependency baru; satu pasang quote membungkus seluruh value env; verifikasi env framework via `node --env-file=.env.local -e "console.log(process.env.X)"` atau tes fungsional, bukan `pm2 env`.
**Pencegahan:** Sama seperti temuan di atas — ketiganya berlaku umum untuk deploy VPS project ini ke depan.

---

## [2026-07-20] URL dari service eksternal yang butuh auth header tidak boleh di-embed langsung ke `<img src>`/`<a href>` — proxy di server
**Masalah:** QR code WhatsApp tidak muncul di modal setup admin — awalnya terlihat seperti masalah Mixed Content.
**Root cause:** Endpoint GOWA `/statics/qrcode/*.png` selalu butuh header `Authorization: Basic` DAN `X-Device-Id` (dikonfirmasi via curl langsung) — `<img>` tidak bisa mengirim header custom, jadi URL mentah tidak pernah bisa langsung di-embed di browser, bukan cuma soal http vs https.
**Fix:** Endpoint API sendiri fetch bytes gambar QR di server (dengan auth benar), konversi ke base64 data URL, kembalikan ke client.
**Pencegahan:** Kalau ada field url/link dari service eksternal yang akan di-embed langsung di browser, jangan asumsikan itu publicly-fetchable tanpa kredensial — verifikasi dengan curl langsung. Kalau butuh auth, satu-satunya cara aman adalah proxy/fetch di server sendiri.

---

## [2026-07-20] Kolom `jsonb(...).notNull()` tidak boleh ditulis `null` untuk "hapus" — DELETE row, bukan UPDATE ke null
**Masalah:** Klik "Nonaktifkan" WhatsApp Gateway men-crash Server Component render.
**Root cause:** Action menulis `upsertSettings(..., {whatsapp_config: null})` untuk "menghapus" config — tapi kolom `settings.value` bertipe `jsonb().notNull()`. Drizzle mengirim literal SQL NULL untuk value JS null → PostgreSQL menolak.
**Fix:** Helper baru `deleteSetting()` — DELETE row, bukan UPDATE value ke null.
**Pencegahan:** Kolom `jsonb(...).notNull()` tidak pernah boleh ditulis `null` untuk mengosongkan/menghapus sebuah key. Kalau maksudnya "reset ke tidak ada", hapus row-nya, bukan upsert dengan null.

---

## [2026-07-20] Combobox berbasis cmdk — `CommandItem value` wajib label untuk filtering, bukan ID
**Masalah:** Search di banyak Combobox generik (10+ pemakai) tidak pernah menemukan hasil meski data ada.
**Root cause:** `<CommandItem value={opt.value}>` mengisi `value` cmdk (dasar filter bawaan) dengan UUID opsi, bukan labelnya — ketik nama dibandingkan ke string UUID, tidak pernah match.
**Fix:** `value={opt.label}` untuk filtering + `onSelect={() => onValueChange(opt.value)}` (ambil ID via closure).
**Pencegahan:** Setiap kali membuat/mereview Combobox berbasis cmdk, `value` wajib berisi teks yang ingin dicocokkan pencarian (label), bukan identifier internal — resolve ID sesungguhnya via closure di `onSelect`. `shouldFilter={false}` + search server-side adalah pengecualian aman.

---

## [2026-07-19] Guard permission di layout/page tidak melindungi Server Action — Server Action perlu guard sendiri
**Masalah:** Audit menemukan 4 Server Action read hanya cek `getTenantAccess(slug)` (user valid, role apapun) — tidak cek level permission, padahal semua mutation action di file yang sama konsisten pakai guard permission.
**Root cause:** Guard di layout hanya menutup jalur navigasi UI — Server Action adalah endpoint POST yang bisa dipanggil langsung (curl/devtools dengan cookie sesi valid) tanpa membuka halaman yang memanggilnya.
**Fix:** Tambah guard permission eksplisit di keempat action.
**Pencegahan:** Guard permission di layout/page level tidak pernah cukup sebagai satu-satunya lapis pertahanan untuk Server Action. Setiap Server Action yang mengembalikan data sensitif wajib punya guard permission sendiri. Audit berguna: dalam satu file actions.ts, bandingkan guard di action mutasi vs action read.

---

## [2026-07-19] File `lib/*.ts` yang dipakai client DAN server wajib di-split .ts (pure) + .server.ts (DB-touching)
**Masalah:** `tsc --noEmit` lolos bersih, tapi `next build` produksi di VPS gagal total: `Module not found: Can't resolve 'net'/'tls'/'perf_hooks'/'fs'`.
**Root cause:** Satu file re-export semua dari package DB — satu client component yang import apa pun dari file itu menarik SELURUH package DB ke bundle browser (package itu punya top-level side-effect import yang membuka koneksi Postgres, tidak bisa di-tree-shake). `tsc` tidak menangkap ini karena cuma cek tipe, tidak tahu bundler client/server boundary.
**Fix:** Split jadi `nama.ts` (pure, zero import DB, aman client) + `nama.server.ts` (`import "server-only"` di baris pertama, re-export fungsi yang butuh DB).
**Pencegahan:** Setiap kali membuat file `lib/*.ts` baru yang dipakai lintas client dan server, cek apakah file itu mengimpor package DB/server-only secara langsung atau transitif — kalau ya, split dari awal. `tsc --noEmit` tidak cukup untuk verifikasi ini, jalankan `bun run build` produksi sungguhan. Pola ini sudah berulang beberapa kali di project ini.

---

## [2026-07-19] "Hari ini" via `new Date().toISOString()` selalu salah jam 00:00-06:59 WIB; state dari prop via `useState` tidak auto-sync setelah `router.refresh()`
**Masalah:** (1) Termin cicilan pertama langsung berstatus "Terlambat" begitu invoice baru dikonversi. (2) Field nominal nyangkut ke nilai lama setelah invoice dikonversi di halaman yang sama.
**Root cause:** (1) "Hari ini" dihitung via `new Date().toISOString().slice(0,10)` — murni UTC; jam 00:00-06:59 WIB jatuh di tanggal sebelumnya secara UTC. (2) State di-`useState(defaultValue)` hanya dihitung sekali saat mount; `router.refresh()` mengirim prop baru tanpa remount, state lama tetap dipakai.
**Fix:** (1) Anchor "hari ini" ke kalender WIB dulu (`toLocaleDateString("en-CA", {timeZone:"Asia/Jakarta"})`), baru hitung offset. (2) `useEffect`+`useRef` sync ke default terbaru hanya kalau state saat ini masih persis sama dengan default sebelumnya (bukan overwrite langsung, yang akan menimpa edit manual user).
**Pencegahan:** Kode yang MENGHITUNG (bukan cuma menampilkan) "hari ini"/offset tanggal untuk logic bisnis wajib anchor ke kalender timezone tenant — jangan pernah `new Date()` mentah. Komponen client dengan state yang di-inisialisasi dari prop via `useState(propDerivedValue)` tidak otomatis ikut berubah kalau prop berubah tanpa remount — sync via `useEffect` yang membandingkan terhadap nilai default sebelumnya (via `useRef`).

---

## [2026-07-18] `Intl.NumberFormat({style:"currency"})` di client component memicu hydration mismatch (React #418)
**Masalah:** React error #418 tetap muncul di halaman admin billing meski fix `timeZone` untuk tanggal sudah diterapkan.
**Root cause:** Karakter antara "Rp" dan angka yang dihasilkan `style:"currency"` adalah U+00A0 (NBSP), dan keberadaannya bergantung versi ICU/CLDR runtime — server Node.js dan browser client bisa punya versi berbeda, menghasilkan teks berbeda persis.
**Fix:** Ganti jadi `"Rp " + Intl.NumberFormat(locale, {style:"decimal"}).format(n)` — literal "Rp " pakai spasi ASCII biasa, `Intl.NumberFormat` hanya untuk grouping digit.
**Pencegahan:** `Intl.NumberFormat(locale, {style:"currency"})` tidak boleh dipakai di komponen `"use client"` manapun — tidak stabil lintas versi ICU/CLDR server-vs-browser. Selalu bangun manual: literal simbol mata uang + spasi ASCII + `Intl.NumberFormat({style:"decimal"})`. Berlaku sama dengan aturan `timeZone` eksplisit untuk tanggal — keduanya kelas "SSR/CSR formatting environment-dependent".

---

## [2026-07-18] Upload file dari sumber tak terkontrol — jangan percaya `file.type`/ekstensi, decode isi byte
**Masalah:** Customer upload foto bukti transfer HEIC dari galeri iPhone — "terlihat berhasil" di HP customer, tapi admin (desktop) tidak melihat bukti sama sekali.
**Root cause:** (1) `file.type` HEIC dari galeri sering kosong di browser mobile → gagal validasi MIME diam-diam. (2) HEIC tidak native-viewable di kebanyakan browser desktop — render blank meski URL valid tersimpan.
**Fix:** Endpoint upload decode isi file pakai Sharp (bukan tebak dari MIME/ekstensi), paksa konversi ke WebP sebelum simpan.
**Pencegahan:** Untuk fitur upload foto dari sumber tak terkontrol (HP customer) di modul manapun, jangan pernah percaya `file.type` atau nama file sebagai sumber kebenaran format. Kalau ada library image-processing di project, selalu decode+convert di server ke format universal sebagai satu-satunya sumber kebenaran.

---

## [2026-07-17] Server Action yang ubah data publik wajib `revalidatePath` ke halaman publik, bukan cuma admin
**Masalah:** Setting desain section landing sudah tersimpan tapi front-end publik masih tampilkan versi lama.
**Root cause:** Action hanya `revalidatePath` ke path admin — tidak pernah ke halaman publik, yang jadi 100% bergantung ISR timer, terasa seperti "tidak update" kalau dicek sebelum timer selesai.
**Fix:** Tambah `revalidatePath` ke path publik yang relevan (homepage + halaman biasa).
**Pencegahan:** Setiap Server Action yang mengubah data yang dibaca halaman publik (bukan cuma admin) wajib `revalidatePath` ke path publiknya juga — jangan cukup revalidate path admin lalu berasumsi ISR timer "menyusul sendiri". Cek apakah ada halaman `(public)/[tenant]/...` yang query tabel yang sama.

## [2025-04] `<SelectItem value="">` tidak valid di Radix — pakai sentinel eksplisit
**Masalah:** Error Radix saat memakai `<SelectItem value="">` untuk opsi "tidak ada pilihan".
**Root cause:** Radix melarang empty string sebagai value karena dipakai sebagai sentinel internal "clear selection".
**Fix:** Gunakan sentinel eksplisit seperti `value="none"`, konversi ke `null` sebelum dikirim ke server action.
**Pencegahan:** Berlaku di semua `SelectItem` di seluruh aplikasi — jangan pernah `value=""`, selalu sentinel string eksplisit yang dikonversi ke `null`/`undefined` di boundary sebelum ke server.

---

## [2025-04] Auth gate jangan diduplikasi di middleware DAN layout tanpa koordinasi — pikirkan partial state
**Masalah:** Infinite redirect loop — `signUp.email()` berhasil tapi `registerAction` (buat tenant) gagal, user punya session tapi tidak punya tenant. `middleware.ts` blok `/register` → redirect `/dashboard-redirect` → `AuthLayout` juga redirect semua user login ke sana → tidak ada tenant → redirect balik ke `/register?error=no-tenant` → loop tak henti.
**Root cause:** Auth gate diduplikasi di dua tempat (middleware + layout) yang saling bertabrakan, tanpa mempertimbangkan state "berhasil sebagian" (signup sukses, provisioning gagal).
**Fix:** `middleware.ts` hapus `/register` dari `AUTH_PAGES`; `AuthLayout` cek tenant dulu (punya → dashboard, belum → render halaman); `register/page.tsx` skip `signUp` kalau email sudah ada, langsung ke `registerAction`.
**Pencegahan:** Auth gate jangan diduplikasi di middleware DAN layout tanpa koordinasi eksplisit. Selalu pikirkan "partial state": kalau step 1 berhasil tapi step 2 gagal, user harus bisa recover. Setiap redirect chain harus punya exit condition — hindari pola A → B → A. (Kelas bug yang sama muncul lagi berkali-kali di project ini dalam bentuk berbeda — lihat lesson lain soal redirect loop `/akun`.)

---

## [2025-04] Setelah ganti port dev server, `BETTER_AUTH_URL`/`NEXT_PUBLIC_APP_URL` wajib ikut diganti
**Masalah:** Error "An unexpected response was received from the server" dari Better Auth client setelah ganti port dev server.
**Root cause:** Server return HTML (bukan JSON) karena port di `.env.local` tidak cocok lagi dengan port dev server yang aktual berjalan.
**Fix:** Update `BETTER_AUTH_URL` + `NEXT_PUBLIC_APP_URL` di `.env.local`, restart server, clear cookie browser.
**Pencegahan:** Setiap kali ganti port dev server, langsung cek dan update kedua env var ini — jangan tunggu sampai muncul error auth yang membingungkan.

---

## [2026-05] 4 gotcha migrasi URL admin `/{slug}/*` → `/app/{slug}/*`
**Masalah:** Migrasi struktur URL admin (pindah dari berbagi namespace dengan publik ke prefix `/app/`) menyisakan beberapa kelas bug yang baru ketahuan setelah deploy.
**Root cause/temuan:** (1) Grep audit `href.*${slug}` tidak menangkap import statement `from "@/app/(dashboard)/[tenant]/..."` — format string berbeda dari href, import path yang mengarah ke folder lama lolos audit. (2) Halaman baru yang pakai `useSearchParams()` gagal build production di Next.js 15 kalau tidak dibungkus `<Suspense>`. (3) Redirect 301 `next.config.ts` untuk backward-compat URL lama butuh regex `:slug` dengan negative lookahead supaya tidak salah-tangkap `/api`, `/app`, `/platform`. (4) Audit yang hanya scope ke `(dashboard)/` dan `components/dashboard/` melewatkan link admin di `(public)/` dan `components/website/public/` (tombol "Dashboard Admin" di header, redirect pengurus di halaman akun, link invite) — baru ketahuan dari error report mobile.
**Fix:** Audit migrasi URL serupa ke depan wajib grep 4 area terpisah: (a) `redirect()`/`revalidatePath()` di actions, (b) `href`/`router.push` di dashboard, (c) `from "@/app/(dashboard)/[tenant]/` untuk import path, (d) `slug}/dashboard` dkk di `app/(public)`, `app/(auth)`, `components/website`, `components/akun` — area (c) dan (d) paling sering terlewat.
**Pencegahan:** Checklist post-deploy migrasi URL: buka Incognito, login sebagai pengurus, klik "Dashboard Admin" dari header depan, buka link invite, cek `/akun` sebagai pengurus, cek behavior di mobile (beda dari desktop), cek `pm2 logs` untuk error 404/exception baru.

---

## [2026-05] drizzle-kit `strict: true` hang di CI/VPS non-interaktif; bash `!` dalam double-quote memicu history expansion
**Masalah:** (1) `drizzle-kit` dengan `strict: true` minta konfirmasi terminal interaktif — di VPS/CI non-interaktif ini hang lalu exit code 1. (2) Password/value yang mengandung `!` dalam double-quote di bash men-trigger history expansion, menyebabkan command SSH/env error yang membingungkan.
**Root cause:** (1) Mode strict dirancang untuk sesi interaktif developer, tidak cocok script otomatis/SSH non-tty. (2) Bash history expansion (`!`) aktif default di shell interaktif bahkan di dalam double-quote (tidak di single-quote).
**Fix:** (1) Untuk produksi, jalankan SQL migration file langsung via psql berurutan, skip `drizzle-kit strict` di jalur deploy otomatis. (2) Selalu bungkus value yang mengandung `!` dengan single quote.
**Pencegahan:** Jangan andalkan `drizzle-kit` mode strict untuk migrasi otomatis VPS/CI — pakai raw SQL file + psql. Untuk command yang menyertakan password/secret di shell, default ke single-quote kecuali butuh interpolasi variable.

---

## [2026-05] Urutan DDL tabel dengan FK di `create-tenant-schema.ts` harus mengikuti dependency, bukan urutan penulisan bebas
**Masalah:** Tabel `letters` sempat dibuat SEBELUM `officers` di DDL, padahal `letters` punya `REFERENCES officers(id)` — error saat register tenant pertama kali.
**Root cause:** Tidak ada pengecekan otomatis urutan definisi tabel vs dependency FK-nya saat menulis DDL manual berurutan dalam satu file besar.
**Fix:** Pindahkan definisi `divisions` dan `officers` ke sebelum `letters`.
**Pencegahan:** Setiap kali menambah kolom FK baru (`REFERENCES tabel_lain(id)`) ke DDL tenant schema, cek ulang apakah `tabel_lain` sudah didefinisikan lebih awal di file yang sama.

---

## [2026-05] Query `LIKE` terhadap JSONB `::text` harus ikut format spasi serialisasi PostgreSQL
**Masalah:** Query `WHERE content::text LIKE '%"src":"website/%'` mengembalikan 0 rows padahal data yang dicari ada.
**Root cause:** PostgreSQL menyerialisasi JSONB ke text dengan spasi setelah colon (`"src": "..."`), bukan tanpa spasi seperti yang lazim ditulis manual di string literal.
**Fix:** Ubah pattern jadi `LIKE '%"src": "website/%'` (ada spasi setelah colon).
**Pencegahan:** Setiap kali menulis query `LIKE`/pattern-match terhadap kolom JSONB yang di-cast `::text`, cek dulu format serialisasi aktual PostgreSQL (spasi setelah `:` dan `,`) — jangan asumsikan format compact seperti `JSON.stringify()` JavaScript.

---

## [2026-05] Keputusan infra: PM2 (`next start`) untuk aplikasi, Docker HANYA untuk PostgreSQL+MinIO — jangan campur
**Masalah:** Aplikasi Next.js sempat ambigu mau dijalankan via Docker container atau PM2 — dua pendekatan build yang tidak kompatibel dicampur bisa bikin deploy gagal diam-diam.
**Root cause:** `output: "standalone"` di `next.config.ts` menghasilkan `.next/standalone/` dengan server.js sendiri — beda total dengan `next start` yang baca `.next/` biasa.
**Fix/Keputusan terkunci:** Aplikasi dijalankan via PM2 (`ecosystem.config.cjs` di root repo, `script: "next"`, `args: "start"`, `exec_mode: "fork"`). Docker HANYA untuk PostgreSQL + MinIO. Hapus `output: "standalone"` dari `next.config.ts` untuk target PM2. Deploy ulang: `git pull && bun run build --filter=@jalajogja/web && pm2 restart jalajogja --update-env`. Migrasi DB VPS lewat `docker compose exec -T postgres psql ...` (Postgres jalan di container) — urutan wajib: migrate DB dulu, baru restart PM2. Reset PM2 kalau perlu: `pm2 delete jalajogja` → `pm2 start ecosystem.config.cjs` → `pm2 save`.
**Pencegahan:** Jangan pernah aktifkan `output: "standalone"` selama app dijalankan via PM2 `next start` — dua mode ini didesain untuk jalur deploy berbeda.

---

## [2026-05] Path param dinamis (`[id]`) yang query kolom UUID wajib divalidasi formatnya dulu sebelum hit DB
**Masalah:** `invalid input syntax for type uuid: "ikpmjogja"` — crash langsung di level driver PostgreSQL saat bot/request manual hit endpoint dengan path segment yang bukan UUID.
**Root cause:** Route dinamis `[id]` menerima string apa saja dari URL dan langsung dipakai untuk query ke kolom bertipe UUID tanpa validasi format.
**Fix:** Tambah regex check sebelum query (`/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i`); kalau tidak match, return 400 early tanpa hit DB.
**Pencegahan:** Setiap API route yang menerima ID sebagai path param yang akan dipakai untuk query kolom UUID wajib validasi format UUID di awal handler, sebelum query dijalankan.

---

## [2026-05] Error "Failed to find Server Action" di log setelah deploy adalah perilaku normal, bukan bug
**Masalah:** `[Error: Failed to find Server Action "x"...]` muncul berkali-kali di error log (PM2) setelah setiap deploy, terlihat seperti bug.
**Root cause:** Next.js meng-hash setiap server action saat build — hash berbeda di tiap deployment. User yang masih membuka tab browser versi sebelum deploy lalu submit form akan mengirim hash lama yang tidak dikenali server baru.
**Fix:** Tidak perlu tindakan — user cukup refresh browser, error hilang sendiri.
**Pencegahan:** Jangan habiskan waktu debug error ini kalau muncul pada tab/sesi lama yang belum di-refresh setelah deploy. Investigasi serius hanya kalau error muncul terus-menerus pada request BARU.

---

## [2026-09-13] OTP dikirim ke nomor yang diketik client sendiri bukan bukti kepemilikan identitas yang diklaim
**Masalah:** Audit keamanan bertahap (Fase 3) menemukan varian BARU dari celah identity-takeover yang sudah pernah difix di `lib/akun-identity.ts` (lesson `[2026-07-31]` di atas) — kali ini lewat jalur klaim-by-ID. `GET /api/akun/lookup-member?stambuk=` (publik) mengembalikan `memberId` untuk siapa pun yang tahu/menebak nomor stambuk. `POST /api/akun/register` mode `claimMemberId` hanya cek member belum punya akun + email belum dipakai — TIDAK PERNAH verifikasi pendaftar benar pemilik identitas itu. OTP-nya sendiri (kalau WA gateway aktif) dikirim ke nomor HP yang **diketik bebas oleh pendaftar di form** (`phone` state client), bukan ke `contacts.phone`/`whatsapp` milik member yang diklaim — jadi OTP tidak pernah membuktikan apa pun. Kalau WA gateway tenant belum aktif, klaim lolos tanpa verifikasi sama sekali.
**Root cause:** Fix `[2026-07-31]` menutup jalur auto-link by email-match, tapi jalur klaim-by-ID (`claimMemberId`, sudah ada lebih dulu) tidak pernah diaudit dengan pertanyaan yang sama: "apakah OTP di sini benar-benar mengonfirmasi kepemilikan nomor yang TERCATAT di identitas yang diklaim, atau cuma nomor yang diketik user saat itu?" Dua implementasi verifikasi identitas berbeda di file yang berbeda, satu terlanjur benar (auto-link direvert total), satu lolos sampai audit menyeluruh.
**Fix:** `/api/akun/send-otp` dan `/api/akun/verify-otp` — kalau `type=register` + `claimMemberId` terisi, resolve nomor OTP dari `members.contactId → contacts.whatsapp/phone` SERVER-SIDE, abaikan total `phone` dari body request. `verify-otp` menerbitkan `claimToken` sekali-pakai (tabel `verification`, TTL 10 menit) setelah OTP cocok — `/api/akun/register` WAJIB validasi `claimToken` ini (via `DELETE ... RETURNING` atomic, bukan SELECT-lalu-DELETE terpisah supaya tidak race) sebelum lanjut ke mutasi `members`, dan klaim tanpa `claimToken` valid ditolak tanpa pengecualian — tidak lagi tunduk ke toggle admin "OTP aktif/tidak" yang sebelumnya bisa membuat klaim lolos tanpa verifikasi apa pun.
**Pencegahan:** Kalau ada DUA cara identitas bisa "diklaim" (email-match vs ID-langsung, atau kombinasi lain), fix di satu jalur TIDAK otomatis menutup jalur lain — audit ulang keduanya dengan pertanyaan yang sama. OTP/kode verifikasi apa pun HARUS dikirim ke kontak yang tercatat di sistem untuk identitas yang diklaim, TIDAK PERNAH ke kontak yang diketik bebas oleh pihak yang sedang mengklaim — kalau tidak, OTP cuma teater keamanan (mengonfirmasi "pendaftar bisa terima WA", bukan "pendaftar adalah pemilik identitas ini"). Proof-of-verification yang dipakai lintas-request (OTP tervalidasi di step 1 → dipakai di step 2 mutasi) wajib token sekali-pakai yang dikonsumsi via satu statement DB atomic (`DELETE...RETURNING`), bukan flow control client-side semata (client bisa saja panggil endpoint step 2 langsung, skip step 1 sama sekali).

---

## [2026-09-13] `bun audit | tail -N` bisa memotong temuan; `bun audit` sendiri bisa false-positive di dependency transitif ter-dedup
**Masalah:** Audit keamanan bertahap sesi ini awalnya melaporkan "62 vulnerabilities" ke user berdasarkan `bun audit 2>&1 | tail -60` — ternyata OUTPUT ASLINYA lebih panjang dari 60 baris, `tail -60` diam-diam memotong bagian AWAL laporan. Setelah dijalankan ulang tanpa `tail`, muncul temuan yang sebelumnya tidak terlaporkan sama sekali ke user, termasuk **1 CRITICAL di `better-auth`** (OAuth refresh-token replay) yang sempat lolos dari laporan pertama. Terpisah, setelah upgrade `sharp` ke versi aman, `bun audit` MASIH melaporkan `sharp <0.35.0` vulnerable "via next" — investigasi manual ke `bun.lock` membuktikan hanya ADA SATU versi sharp ter-resolve (yang sudah aman), jadi ini false-positive: `bun audit` tampaknya mencocokkan declared range di package.json (Next.js mendeklarasikan `sharp: "^0.34.3 || ^0.35.3"` sebagai optionalDependency) terhadap advisory, bukan versi yang BENAR-BENAR ter-lock/resolve.
**Root cause:** (1) Kebiasaan pipe `| tail -N` ke command yang outputnya tidak diketahui panjangnya sebelumnya — aman untuk command dengan output pendek yang sudah dikenal, berbahaya untuk audit/scan tool yang volumenya tidak terprediksi. (2) `bun audit` tidak selalu membedakan "range yang diizinkan mengandung versi vulnerable" vs "versi yang benar-benar terkunci di lockfile vulnerable" — perlu cross-check manual ke `bun.lock` (grep `"nama-package":\s*\[` untuk versi yang benar-benar resolve) sebelum menyimpulkan sebuah temuan itu nyata.
**Fix:** Selalu jalankan `bun audit` TANPA `tail`/`head` kalau tidak yakin panjang outputnya (redirect ke file kalau perlu dibaca ulang, jangan potong langsung di pipe). Untuk tiap temuan yang "curiganya" masih muncul setelah upgrade, cross-check `grep -n '"<package>":\s*\[' bun.lock` — kalau resolusi lockfile-nya sudah versi aman, itu false-positive (biasanya karena tool audit mencocokkan manifest range, bukan lockfile).
**Pencegahan:** Jangan pipe command audit/scan ke `tail`/`head` tanpa tahu dulu berapa panjang outputnya. Kalau `bun audit` (atau tool sejenis) masih melaporkan sebuah temuan setelah versi yang dipakai sudah dinaikkan, verifikasi dulu ke lockfile sebelum melapor ke user sebagai "belum fixed" — bisa jadi false-positive by design tool-nya.

## [2026-09-13] Root vs `apps/web` package.json — deklarasikan dependency di workspace yang benar-benar memakainya
**Masalah:** Beberapa runtime dependency (`@aws-sdk/client-s3`, `@radix-ui/react-switch`, `lucide-react`, `jsqr`, dll) genuinely dipakai kode `apps/web` tapi cuma terdaftar di `dependencies` root `package.json` — lolos build lokal karena Bun workspace hoisting, tapi salah tempat (root harusnya cuma untuk tooling lintas-workspace kayak `turbo`).
**Root cause:** `bun add <pkg>` dijalankan dari root repo tanpa `--cwd apps/web` atau `-F @jalajogja/web`, jadi entry masuk ke root `package.json` alih-alih workspace yang benar.
**Fix:** Pindahkan ke `dependencies`/`devDependencies` `apps/web/package.json` (atau `packages/db/package.json` kalau memang dipakai di situ), install ulang, `type-check` + `build` full untuk verifikasi.
**Pencegahan:** Kalau menambah dependency baru untuk kode yang hidup di `apps/web`, selalu `bun add <pkg> --cwd apps/web` (bukan `bun add <pkg>` polos dari root) — kecuali dependency itu memang lintas-workspace (dipakai `packages/db` juga).

---

## [2026-09-13] `content` Tiptap tersimpan sebagai JSON bebas dari client — wajib disanitasi di titik RENDER, bukan diasumsikan trusted karena "dari editor sendiri"
**Masalah:** `renderBody()` (`lib/letter-render.ts`, dipakai render post/halaman/surat publik) merender `embedBlock.attrs.html` mentah via string interpolasi langsung ke HTML output (`<div>${html}</div>`), dan `link` mark meng-escape karakter HTML tapi tidak memvalidasi skema `href` (`javascript:` lolos). Server Action `updatePostAction`/`createPostAction` menerima `content` sebagai JSON bebas dari client TANPA validasi struktur apa pun — siapa pun dengan akses "website: full" di suatu tenant (termasuk custom role yang mungkin kurang dipercaya daripada owner) bisa memanggil action langsung (bypass UI editor) dengan payload berisi script/javascript: href, tereksekusi untuk SEMUA pengunjung publik tenant itu.
**Root cause:** Asumsi implisit "konten yang lewat editor Tiptap sendiri pasti aman" — padahal jalur masuknya adalah Server Action yang menerima JSON mentah, bukan DOM Tiptap yang sudah di-sanitize browser. Skema HTML dari oEmbed pihak ketiga (`embed-block-ext.ts`, YouTube/Instagram/noembed.com) makin memperkuat asumsi salah ini karena kontennya "terlihat" datang dari sumber terpercaya, padahal disimpan lewat jalur yang sama persis dengan input arbitrary.
**Fix:** `sanitizeEmbedHtml()` (whitelist tag/attribute via `sanitize-html`, plus host-whitelist khusus untuk `iframe`/`script` karena dua tag itu satu-satunya yang bisa eksekusi kode — scheme-whitelist saja tidak cukup untuk keduanya) dan `sanitizeLinkHref()` (whitelist skema `http/https/mailto/tel`/relatif) dipanggil di titik RENDER (`renderBody`), bukan di titik save — otomatis menutup konten lama yang sudah tersimpan sebelum fix ini juga, tidak perlu migration data.
**Pencegahan:** Kalau ada field yang disimpan sebagai "rich content" (JSON Tiptap, HTML, Markdown) dari Server Action yang menerima payload client secara longgar (tanpa Zod/schema validation, pola umum di project ini) — JANGAN asumsikan aman karena "cuma bisa diisi lewat editor kami sendiri". Validasi/sanitasi di titik RENDER publik, karena itu satu-satunya titik yang menjamin cakupan penuh (data lama + baru, jalur UI + jalur langsung ke Server Action).

## [2026-09-13] Action baru di file `actions.ts` yang sudah punya banyak sibling actions — WAJIB disamakan pattern authorization-nya, mudah kelewat kalau ditambah belakangan
**Masalah:** `saveVariationsAction`/`generateVariationsAction` (`toko/actions.ts`) cuma cek `getTenantAccess(slug)` — tidak ada `hasFullAccess(access.tenantUser, "toko")` yang konsisten dipanggil di 13 sibling action lain di file yang sama persis. Role dengan akses toko `"none"`/`"read"` (mis. bendahara) bisa create/update/delete variasi produk termasuk harga & stok, padahal harusnya tidak berwenang.
**Root cause:** Kedua action ini kemungkinan ditambahkan di iterasi terpisah (fitur "Variasi Produk" datang belakangan dari fitur produk dasar) tanpa proses eksplisit "copy pattern dari action lain di file yang sama" — gampang lolos karena secara fungsional kode tetap jalan normal untuk user yang authorized, cuma tidak menolak yang tidak authorized.
**Fix:** Tambah baris `if (!hasFullAccess(access.tenantUser, "toko")) return { error: "Akses ditolak." };` persis setelah `getTenantAccess`, sama seperti sibling actions.
**Pencegahan:** Setiap kali menambah Server Action baru ke file `actions.ts` yang sudah berisi banyak actions lain untuk modul yang sama — WAJIB grep dulu pattern authorization yang dipakai sibling actions di file itu (`grep -n "hasFullAccess\|hasReadAccess\|canAccess" <file>`) dan samakan persis, jangan cuma pastikan `getTenantAccess` ada. Kalau review/audit menemukan SATU action tanpa permission check di file yang isinya konsisten pakai permission check, itu sinyal kuat ada action lain yang lolos juga — cek semua action di file yang sama, bukan cuma yang ditemukan pertama.

## [2026-09-13] Auth-check dengan pola `if (SECRET) { cek header }` fail-OPEN kalau env var kosong — selalu fail-closed
**Masalah:** `GET /api/cron/verify-domains` membungkus pengecekan `CRON_SECRET` dalam `if (CRON_SECRET) { ... }` — kalau env var tidak diset di suatu environment, blok pengecekan dilewati SELURUHNYA dan endpoint jadi publik tanpa auth apa pun (bisa dipicu siapa saja, membocorkan daftar custom domain tenant + status DNS-nya). 8 route cron lain di project yang sama sudah benar: `if (header !== process.env.CRON_SECRET) return 401` — fail-closed, karena `header !== undefined` tetap `true` kecuali header literal string `"undefined"`.
**Root cause:** Pola `if (SECRET) { ... }` ditulis dengan asumsi "kalau belum di-set berarti mode dev, lewatkan saja" — asumsi yang masuk akal untuk local dev TAPI berbahaya kalau env var itu genuinely lupa di-set di production (tidak ada sinyal error yang memberi tahu, endpoint diam-diam terbuka).
**Fix:** Ganti ke pola fail-closed yang sama dengan 8 route cron lain: `if (req.headers.get("authorization") !== \`Bearer ${CRON_SECRET}\`) return 401` — tanpa syarat pembungkus apa pun.
**Pencegahan:** JANGAN PERNAH tulis auth-check dengan pola `if (secretEnvVar) { cek }` — itu berarti "env var kosong = lewati pengecekan = akses terbuka". Selalu bandingkan header/token ke `process.env.X` secara LANGSUNG tanpa pembungkus kondisional, supaya env var kosong menghasilkan mismatch (ditolak), bukan bypass. Kalau menulis endpoint cron/internal baru, samakan persis pattern-nya dengan endpoint cron existing di project (grep dulu, jangan reimplementasi dari nol).

---

## [2026-09-13] `displayAuthorId = null` yang didesain "fallback ke Tim Redaksi" ternyata jatuh ke fallback LAIN yang tidak terlihat dari titik penulisan kode
**Masalah:** `docs/arsitektur-import-export-post-wordpress.md` § 2.4 mendesain: kalau nama penulis WordPress tidak bisa di-resolve, `displayAuthorId` dibiarkan `null` dan "byline publik jatuh ke fallback default sistem ('Tim Redaksi')". Yang TIDAK diperiksa saat menulis desain ini: `post-detail-view.tsx` (komponen render, ditulis terpisah untuk kebutuhan post BIASA, bukan spesifik untuk import) punya fallback chain-nya SENDIRI untuk `displayAuthorId = null` — yaitu resolve ke `posts.authorId` (untuk post biasa ini masuk akal: itu memang admin yang menulis post itu). Untuk post HASIL IMPORT, `authorId` bukan penulis, melainkan admin yang menjalankan proses import — tapi komponen render tidak tahu/tidak peduli asal-usul post-nya, jadi tetap fallback ke situ. Hasilnya: alih-alih "Tim Redaksi", yang tampil adalah nama+foto admin importer di semua post yang gagal resolve penulis (dikonfirmasi nyata: 480/480 post di satu tes live).
**Root cause:** Desain arsitektur ditulis dengan asumsi "kalau field X kosong, sistem PASTI fallback ke Y" tanpa menelusuri KODE AKTUAL komponen render yang mengonsumsi field itu — asumsi tersebut tercatat sebagai fakta desain, bukan diverifikasi. Komponen render (`post-detail-view.tsx`) sendiri punya logic yang BENAR untuk use-case aslinya (post biasa) tapi salah kalau dipakai lintas-konteks (post hasil import) tanpa disesuaikan.
**Fix:** `resolveOrCreateAuthor()` diubah supaya TIDAK PERNAH mengembalikan `null` karena nama kosong — fallback ke `post_authors` generik ("Tim Redaksi", find-or-create sama seperti penulis asli) SEBELUM ditulis ke `displayAuthorId`, bukan mengandalkan komponen render untuk fallback yang benar. Prinsipnya: kalau ada beberapa lapis fallback (data layer → render layer), pastikan lapis yang PALING TAHU KONTEKS (di sini: proses import, yang tahu `authorId`-nya cuma audit trail) yang menutup gap-nya, jangan berharap lapis render generik menebak konteks itu.
**Pencegahan:** Kalau menulis dokumen arsitektur yang mengklaim "field X kosong → fallback ke Y" — WAJIB verifikasi ke kode AKTUAL komponen yang mengonsumsi field X itu (baca fungsi resolusinya baris-per-baris), jangan asumsikan dari nama fallback yang "terdengar benar". Kalau ada dua konteks berbeda yang sama-sama menulis ke field yang sama (post biasa vs post hasil import, keduanya menulis `posts.authorId`/`displayAuthorId`) tapi SEMANTIK field itu beda antar konteks (authorId = penulis vs authorId = admin importer) — commit ke fallback yang aman di titik PALING SPESIFIK (proses import), jangan biarkan komponen render generik yang menebak.

## [2026-09-15] `pickupMapsUrl` dari checkout PUBLIK (tanpa auth) ditulis mentah ke DB lalu dirender sebagai `<a href>` — javascript: URI stored-XSS ke admin/mitra
**Masalah:** `checkoutAction` (`cart/actions.ts`, dipanggil dari `/keranjang/checkout` — publik, tanpa login) menerima `CheckoutShippingLine.pickupLocationName`/`pickupAddress`/`pickupMapsUrl` dari client dan menulisnya langsung ke `invoice_shipping_lines` tanpa validasi apa pun (beda dari `deliveryMethod`/`paymentMethod`/`codEnabled`/`pickupEnabled` yang SUDAH di-re-verify server-side terhadap `mitras`/`tokoSettings` di transaction yang sama). `pickupLocationName`/`pickupAddress` aman (dirender sebagai teks JSX biasa, auto-escape React) — tapi `pickupMapsUrl` dirender sebagai `href={sl.pickupMapsUrl}` mentah di 5 tempat: dashboard admin (`invoice-detail-client.tsx`), invoice publik customer (`invoice-public-client.tsx`), halaman pesanan mitra (`pesanan-client.tsx`), dan preview checkout itu sendiri (`checkout-form.tsx`, 2 titik). Siapa pun (anonim) yang checkout dengan grup "Ambil Sendiri" bisa isi `pickupMapsUrl: "javascript:..."` lewat panggilan langsung ke Server Action (bypass UI) — script itu tereksekusi di browser admin/mitra yang klik "Buka di Google Maps →" saat mereka login.
**Root cause:** Field pengiriman (COD/pickup) sejak awal didesain dengan model trust "boolean/enum di-re-verify server, tapi field TEKS (nama/alamat/URL lokasi) dianggap aman karena 'cuma ditampilkan'" — asumsi ini benar untuk teks biasa (React auto-escape) tapi SALAH khusus untuk field yang dipakai sebagai `href`, karena skema URL (`javascript:`/`data:`) tidak "di-escape" oleh React, cuma isi teksnya. Ditemukan saat security review menyeluruh sebelum push 3 fitur pengiriman per-produk baru — fitur "Lokasi Ambil Sendiri per-produk" memperbesar permukaan (field sekarang legitimate berasal dari 3 sumber: produk/mitra/toko) tapi gap trust-nya sendiri sudah ada sejak fitur COD & Ambil Sendiri awal (§ 14 `docs/arsitektur-billing.md`).
**Fix:** `lib/safe-url.ts` — `isSafeExternalUrl()` pakai konstruktor `URL` (bukan `startsWith` string, supaya tidak dilewati trik whitespace/karakter kontrol) untuk memastikan protokol `http:`/`https:` saja. Diterapkan DUA lapis: (1) titik tulis (`checkoutAction` + `createOrderAction`) — URL yang lolos validasi disimpan, selainnya di-null-kan; (2) titik render (kelima file di atas) — guard `isSafeExternalUrl(x) &&` sebelum render `<a href>`, defense-in-depth untuk baris data lama yang mungkin sudah tersimpan sebelum fix ini (juga menutup baris manapun yang lolos dari jalur lain di masa depan).
**Pencegahan:** Kalau ada field TEKS dari input yang tidak sepenuhnya dipercaya (client checkout publik, atau apa pun yang bisa dipanggil langsung ke Server Action tanpa lewat UI) yang NANTINYA dipakai sebagai `href`/`src`/URL redirect — jangan asumsikan "field teks otomatis aman karena React escape". Validasi skema URL (`isSafeExternalUrl()`) WAJIB di titik simpan DAN titik render setiap kali field semacam itu dipakai sebagai atribut URL, bukan cuma di satu titik. Kalau audit menemukan satu titik render `href={x}` tanpa guard, grep semua occurrence nama field yang sama (`grep -rn "<fieldName>"`) — kemungkinan besar ada beberapa titik render paralel yang sama-sama lolos (di sini ada 5).

<!-- Semua chunk log kronologis (0, A, B, C, D, 2, 5, 6, 7, 8) + section "## Lessons Learned"/"Arsitektur Modul Toko"/"Arsitektur Login Universal" lama sudah selesai dimigrasikan -->

## [2026-10-11] Cron dengan redirect `>> /var/log/...` diam-diam TIDAK jalan bila file log tak bisa ditulis user cron
**Masalah:** baris crontab `stock-check` (`>> /var/log/jalajogja-cron.log 2>&1`) tidak pernah menghasilkan apa pun: user `webane` tidak boleh membuat file di `/var/log` (`touch` → Permission denied). Shell membuka file redirect SEBELUM menjalankan perintah; gagal buka → curl tidak dijalankan sama sekali, tanpa pesan error. Akibatnya cron stok (`/api/cron/stock-check`, `docs/arsitektur-stok.md`) kemungkinan besar tidak berjalan di produksi sampai 2026-10-11.
**Fix:** `sudo touch /var/log/jalajogja-cron.log && sudo chown webane:webane ...`.
**Pencegahan:** setiap kali memasang cron baru: (1) uji `touch` file lognya sebagai user cron; (2) JANGAN buang output ke `/dev/null` (kegagalan tak terlihat); (3) cek `tail` log setelah menit 0 pertama; (4) placeholder di instruksi (mis. `ISI_NILAI_CRON_SECRET`) harus jelas diganti — user hampir menyimpannya apa adanya; (5) `$CRON_SECRET` di crontab hanya ada bila didefinisikan di crontab itu sendiri, tidak otomatis dari `.env.local`.

## [2026-12-24] "Milik tenant ini" bukan bukti boleh mengubah identitas login anggota

- Anggota bersifat lintas tenant, dan Import bisa menautkan anggota tenant lain. Cek `tenant_memberships` saja tidak cukup.
- HP/WA/email kontak = kredensial (login OTP, klaim akun, OTP checkout). Perlakukan seperti password.
- Semua jalur yang membuat login (ubah password, aktivasi, undangan, aktivasi pengurus, import) harus lewat `lib/member-access.server.ts`. Memperbaiki satu jalur tanpa mencari jalur saudaranya meninggalkan celah yang sama terbuka.

## [2026-12-24] Persetujuan yang isinya bisa berubah setelah dilihat
Permintaan pending di-update di baris yang sama (ID tetap) → tombol "Setujui" di layar lama menyetujui isi baru.
Aturan: objek yang menunggu persetujuan bersifat immutable — perubahan isi = baris baru ber-ID baru, yang lama ditutup.

## [2026-12-26] Metadata default di root layout bocor ke situs tenant

`app/layout.tsx` punya `description` platform; setiap halaman tenant yang deskripsinya kosong (`undefined`) mewarisinya —
9 dari 12 artikel di forbis.id tampil di Google dengan teks platform. Pencegahan: jangan taruh teks/ikon/nama platform
di root layout atau sebagai cadangan halaman tenant; `buildMetadata` mewajibkan `siteDescription` sehingga cadangan
selalu milik tenant. Audit SEO harus membaca HTML live, bukan hanya kode.

## [2026-12-26] Dua `<h1>` di hampir semua halaman detail

- **Gejala**: 40 dari 67 halaman publik (lokal) punya dua `<h1>`; dua halaman landing tanpa `<h1>`.
- **Akar**: layout HP dan desktop ditulis sebagai dua pohon HTML; masing-masing mencetak `<h1>`. CSS menyembunyikan salah satunya, HTML tidak.
- **Cegah**: `<h1>` hanya di layout HP, desktop `<DesktopTitle>`; isi editor lewat `demoteH1()`; jalankan `scripts/check-h1.ts` setelah menambah halaman publik.

## [2026-12-26] `access.userId` bukan UUID — jangan ditulis ke kolom `*_by`

- `access.userId` = ID Better Auth (teks). Kolom `created_by`/`confirmed_by`/`checked_in_by` = UUID pengurus tenant →
  pakai `access.tenantUser.id`. Akibat: check-in event selalu gagal tanpa terdeteksi (type-check tidak bisa melihatnya).
- Uji yang meniru sesi WAJIB memakai bentuk ID asli (teks acak), bukan `null` atau UUID.

## [2026-12-26] Nomor HP tak terverifikasi dipakai sebagai identitas → ambil alih akun
- **Pola:** nomor diketik bebas, tetapi dipakai mencari akun (`findUserByPhone`) dan kodenya dikirim ke kanal lain (email akun). Bukti "punya email" diperlakukan sebagai bukti "punya nomor".
- **Aturan:** (1) kode OTP hanya lewat kanal yang membuktikan hal yang diklaim; (2) kode diikat ke tujuannya (akun/anggota + tenant), bukan hanya nomor; (3) semua jalur yang menyimpan nomor wajib `phoneTaken()`; (4) nomor di >1 akun → tolak, jangan pilih salah satu; (5) batas per jam yang dihitung dari baris DB jangan menghapus barisnya.

## [2026-12-26] "Ditutup" di UI bukan penutupan
- `REGISTRATION_OPEN = false` hanya di halaman; Server Action-nya tetap bisa dipanggil siapa saja yang login.
- **Aturan:** saklar fitur dicek di server (action/route). Endpoint bawaan library yang tidak dipakai (`/sign-up`) ditolak.

## [2026-12-26] Menambah status "tidak publik" pada data: saring SEMUA pembaca, termasuk yang tak terlihat
**Gejala**: kolom `offers_service` sudah disaring di direktori, peta, dan section, tapi audit menemukan entri privat
masih muncul di Sinergi (SQL mentah, lintas tenant), statistik publik, dan daftar istilah publik.
**Penyebab**: pembaca dicari lewat nama Drizzle `memberProfessionals`; SQL mentah memakai `member_professionals`.
**Pencegahan**: cari KEDUA nama; satu syarat bersama (`lib/professional-visibility.server.ts`); uji kebocoran harus
dibuktikan gagal saat saringan dibuka (uji pertama lolos palsu karena datanya tidak memicu pencocokan).


## [2026-12-26] Angkatan 1999: periode tersimpan, tapi pembacanya mengabaikannya
**Gejala**: anggota memilih "1999 Akhir", di filter dan kartu tampil sebagai "1999" saja.
**Penyebab**: kartu Sinergi hanya mencetak tahun; pencocokan menganggap periode kosong cocok dengan Awal/Akhir;
filter `/anggota` hanya tahun — dan `.where(...)`-nya memakai SATU filter saja (rantai ternary), bukan semuanya.
**Pencegahan**: angkatan = tahun + periode di setiap pembaca; gabungkan filter dengan `and(...conditions)`.

## [2026-12-26] Layout /akun memasang halaman DUA KALI (HP + desktop)
**Gejala**: radio "1999 Akhir" tampak tidak tercentang di desktop padahal tersimpan; tautan `?edit=` tidak membuka form.
**Penyebab**: dua salinan komponen hidup bersamaan. Radio dengan `name` sama jadi satu kelompok di seluruh dokumen;
efek yang menghapus parameter alamat dijalankan salinan pertama sebelum salinan kedua sempat membaca.
**Pencegahan**: di bawah `/akun`, `name`/`id` wajib unik per salinan (`useId`), jangan mengubah URL/global dari efek
mount, dan uji di lebar HP **dan** desktop.

## [2026-12-26] Form edit admin menimpa Tanggal Bergabung dengan hari ini
**Gejala**: `step1-identity.tsx` memakai `defaultValue={TODAY}` juga di mode edit, padahal halaman edit sudah mengirim
`defaultValues.joinedAt`. Setiap Simpan di tab Identitas mengganti tanggal tersimpan dengan hari ini.
**Dampak**: `tenant_memberships.joined_at` saja. Nomor keanggotaan forum TIDAK terpengaruh (dibuat dari waktu aktivasi,
sekali, lihat `forum-membership-number.server.ts`).
**Pencegahan**: form yang dipakai untuk buat DAN edit: nilai bawaan "buat" tidak boleh berlaku di mode edit.

## [2026-12-27] Menggabungkan form: pembungkus kunci edit ikut hilang

- **Gejala:** Tambah Anggota, langkah 2 selalu ditolak "Data ini sedang atau sudah diubah pihak lain".
- **Akar:** `EditLockGate` ada di shell wizard lama, bukan di form. Saat shell dihapus, anggota baru tidak pernah memegang kunci, sedangkan semua simpan memakai `claimEditLock`. Type-check tidak menangkapnya.
- **Pencegahan:** saat menghapus komponen pembungkus, daftar dulu tugasnya (kunci, izin, provider), lalu uji alur buat-baru sampai selesai di browser, termasuk simpan yang kedua.

## [2026-12-27] Kunci dokumen bertanda tangan: cek juga yang ikut terhapus

- Kunci "sudah TTD" pada satu baris tidak cukup bila ada `ON DELETE CASCADE` ke baris anak (salinan surat massal).
- Syarat `signed_at IS NULL` harus ada di UPDATE/DELETE-nya sendiri, bukan hanya dibaca lebih dulu.
- Nilai pengaturan yang masuk ke HTML server: periksa SEMUA field yang disimpan (`...config` meloloskan `letter_city`).

## [2026-12-27] Halaman bertoken baru: daftarkan ke pengecualian pelacak

- `/{slug}/surat/{token}` sempat memuat GA4/Pixel/GTM sehingga token terkirim ke pihak ketiga. Setiap rute publik yang URL-nya rahasia WAJIB ditambahkan ke regex di `components/website/public/tracking-scripts.tsx`.
- Server Action "update" jangan menerima field milik proses lain (`attachmentUrls`, `bulkParentId`) dari klien.

## [2026-12-27] Skrip penghapus: tolak opsi asing, dan jangan beri perintah sebelum kodenya sampai

- `cleanup-letter-legacy.ts --backup=… --apply` dijalankan di VPS yang belum di-pull versi barunya: `--backup` diabaikan, 13 PDF terhapus tanpa salinan.
- Skrip yang menghapus WAJIB berhenti bila ada argumen tak dikenal.
- Perintah untuk server yang bergantung pada commit baru diberikan SESUDAH push, bukan sebelumnya.
- Temuan ikutan: `scripts/backup-db.sh` gagal membuat `/var/backups/jalajogja` di VPS (belum terbukti pernah jalan).

## [2026-12-27] Editor berhalaman: dua putaran tanpa akhir yang membekukan tab

- `trailingNode` StarterKit menambah paragraf setelah simpul kaki; penjaga yang mewajibkan kaki di akhir memindahkannya → saling membatalkan. Matikan `trailingNode` bila ada simpul yang harus terakhir.
- `shouldRerenderOnTransaction` + paket paginasi (mengirim transaksi sendiri) → putaran render. Perbarui hanya toolbar lewat `editor.on("transaction")`.
- `tsc` tidak menangkap keduanya; wajib dibuka di browser.

## [2026-12-27] Blok flex/grid di editor berhalaman rusak di batas halaman / saat kosong

- `tiptap-pagination-plus` memisah halaman dengan pengganjal `float`. Blok flex/grid berlebar `auto` menyempit
  di sebelah float (bukan turun ke halaman berikut) → wajib `width:100%`.
- Paket memberi `:has(> br.ProseMirror-trailingBreak:only-child) { display: table; width: 100% }`, sehingga sel kosong
  melebar penuh → kembalikan `display` dan `width` dengan `!important` (`EDITOR_ONLY_CSS`).
- Simpul blok baru: uji dalam keadaan KOSONG dan saat MELEWATI batas halaman.

## [2026-12-27] Audit editor surat: HTML mentah di atribut node, data penerima, tanda tangan turunan

- Atribut node yang dipasang lewat `innerHTML` (`docPart`, `embedBlock`) bisa dikirim langsung ke Server Action di
  kedalaman berapa pun → buang secara REKURSIF saat isi dimuat (`withoutRawHtml`), jangan hanya level teratas.
- Argumen Server Action bisa berupa objek walau tipenya `string` → paksa jadi teks dan batasi panjang.
- Data yang ikut "memakai" tanda tangan tetapi tidak masuk perbandingan isi (nomor, penerima salinan) wajib dikunci
  di server.
- Jangan minta koneksi kedua dari pool di dalam transaksi yang memegang kunci baris.
- **Belum ditutup:** `embedBlock` di editor website/produk (`TiptapEditor`) masih merender HTML mentah dari database.

## [2026-12-27] Form kesediaan: id anggota dari klien, token publik di pelacak, DDL tenant baru
- `public.members` yang dibaca berdasarkan id dari klien WAJIB JOIN `tenant_memberships` (`tenantMemberNames`).
- Halaman publik bertoken baru → tambahkan ke pengecualian `tracking-scripts.tsx`, kalau tidak URL-nya terkirim ke
  Google/Meta.
- DDL yang dibangkitkan skrip: uji `createTenantSchemaInDb` sungguhan (satu kutip berlebih = tenant baru gagal dibuat,
  dan type-check tidak melihatnya).

## [2026-12-27] Build di VPS gagal tipe padahal lolos di lokal: sisa pustaka lama di `node_modules`
- **Gejala:** `next build` gagal "prosemirror-model@1.25.4 Node is not assignable to ...@1.25.11" di `field-nodes.ts`.
- **Sebab:** `bun.lock` hanya memuat 1.25.11; VPS masih punya tautan ke 1.25.4 dari pemasangan lama.
- **Obat:** `rm -rf node_modules apps/*/node_modules packages/*/node_modules && bun install --frozen-lockfile`, lalu build.
- **Pencegahan:** sebelum push yang mengubah dependency, buktikan dengan klon bersih + `bun install --frozen-lockfile` + tsc.

## [2026-12-27] Simpan keterangan gambar di Media Library membuat halaman error
`PATCH /api/media/[id]/metadata` mengembalikan baris DB mentah: `url` diubah jadi URL lengkap, `variants` tetap path
relatif. Klien menimpa item di daftar → `next/image` gagal ("is not a valid URL"). **Aturan:** setiap rute yang
mengembalikan baris `media` wajib mengubah `url` DAN `variants` lewat `publicUrl()`.


## [2026-12-29] Ringkasan lintas modul bisa membocorkan data yang dibatasi di modul asalnya
Laporan Tahunan (izin modul `laporan`) merangkum surat; bendahara punya `laporan: edit` tetapi `surat: own`. Saat
memasukkan data modul lain ke laporan/rekap, periksa izin MODUL ASAL untuk rinciannya (`getSuratScope`), bukan hanya
izin modul laporan.

## [2026-12-29] Penjaga berbasis `isUuid` harus fail-closed
Postgres menerima UUID tanpa tanda hubung atau berkurung. Penjaga "bila bukan UUID → boleh lanjut" bisa dilewati,
padahal query sesudahnya mengenai baris yang sama. Bila ID tidak baku: tolak.

---

## [2026-12-29] Upgrade better-auth 1.6 → 1.7: `info.user` Google tidak lagi membawa `id`
**Masalah:** `bun audit` melaporkan 1 critical + 3 high di better-auth < 1.7.7 (tidak ada tambalan di jalur 1.6). Setelah naik ke 1.7.32, `lib/google-token.server.ts` menghasilkan `sub: "undefined"` — kunci penyambungan akun Google salah, **tanpa error type-check** (`String(info.user.id)`).
**Root cause:** 1.7 memindahkan pengenal akun ke `accountSubject` (klaim `sub`), dan `verifyIdToken` per provider diganti `verifyProviderIdToken()`.
**Fix:** `sub` dibaca dari `info.data.sub` dan ditolak bila kosong; verifikasi token lewat `verifyProviderIdToken` (`@better-auth/core`, dideklarasikan di `apps/web`). Tidak ada perubahan skema DB (≥ 1.7.3). `bun audit` tersisa 2 temuan esbuild (hanya alat dev drizzle-kit).
**Pencegahan:** Setiap ganti versi better-auth jalankan `scripts/smoke-auth.ts`, `smoke-google-login.ts`, `smoke-google-register.ts`, `smoke-activation.ts`, `smoke-unlink-account.ts` sebelum dan sesudah. Uji Google sekarang memeriksa nilai `sub` yang tersimpan. Jangan memasang 1.7.0–1.7.2 (skema akun berbeda). Sebelum deploy, pastikan tidak ada akun ganda (`providerId`, `accountId`) — 1.7 menolaknya.

## [2026-12-29] `?category=<teks>` di halaman Dokumen publik → galat 500
**Masalah:** Log VPS: `invalid input syntax for type uuid: "tata-kelola-legalitas"` (tenant `visikita`). Sitemap menerbitkan `/dokumen?category=<slug>`, halamannya mengharapkan ID.
**Root cause:** Dua pembuat alamat memakai kunci berbeda, dan nilai URL langsung dipakai di kolom `uuid`.
**Fix:** Halaman menerima ID atau slug (tautan lama di mesin pencari tetap hidup), teks lain = daftar kosong; sitemap dan kanonik memakai ID.
**Pencegahan:** Nilai dari query string juga harus dicek `isUuid()` sebelum ke kolom uuid — bukan hanya segmen `[id]` (lihat [2026-09-18]).

**Audit keamanan (security-auditor, 2026-12-29):** 0 Critical/High/Medium, 4 Low. Diperbaiki: judul kategori Dokumen hanya untuk kategori yang punya dokumen publik; uji penjaga daftar sosial menuntut 403. Dicek sebelum deploy: akun ganda / kredensial tak cocok (lokal 0). Terbuka (sudah ada sejak 1.6): endpoint bawaan `/api/auth/sign-in/social` menyambung akun terverifikasi tanpa syarat Gmail/Workspace — menutupnya mengubah alur, menunggu keputusan user; OTP login ditandai terpakai tidak atomik.

## [2026-12-29] Satu jalur pemberian akses lupa memvalidasi peran (bisa membuat owner kedua)
**Root cause:** `addExistingAccountAction` menyimpan `data.role` dari klien tanpa `isAssignableRole()`; tipe TypeScript
tidak berlaku saat runtime dan CHECK database mengizinkan `owner`.
**Fix:** Validasi ditambahkan.
**Pencegahan:** Setiap Server Action yang menulis `users.role` / `tenant_invites.role` wajib `isAssignableRole()`.

## [2026-12-29] Mencabut akses dengan menghapus baris `users` gagal untuk akun yang sudah bekerja
**Root cause:** `letters.created_by`, `transactions.created_by`, dll. `NOT NULL REFERENCES users(id)` tanpa `ON DELETE`.
**Fix:** Akses staf dihitung tiap permintaan dari status penugasan, baris `users` tidak dihapus.
**Pencegahan:** Untuk mencabut akses, hitung (bukan hapus). Jalur lama yang masih menghapus (`removeUserAction`) akan
gagal untuk pengguna yang sudah membuat data — belum diperbaiki.

## [2026-12-29] Token pembuktian email tidak boleh lewat SMTP milik tenant
**Root cause:** `sendMailForTenant` mendahulukan SMTP tenant; admin bisa membaca token dan membuat akun atas email orang.
**Fix:** Undangan staf hanya lewat `sendPlatformMail` dengan alamat platform.
**Pencegahan:** Tautan yang membuktikan kepemilikan email/akun selalu dikirim lewat kanal platform.

## [2026-12-29] Menghapus baris pengguna untuk mencabut akses merusak catatan lama
`tenant.users` dirujuk sebagai pembuat/penyetuju di banyak tabel: DELETE gagal (FK tanpa aksi) atau mengosongkan nama
(SET NULL). Cabut akses = ubah status, jangan hapus baris (ADR-0012). Sebelum menghapus baris yang jadi rujukan,
cek `pg_constraint` tabel itu (`confrelid`).

## [2026-12-29] Kolom yang baru dipakai sebagai penentu akses membuka jalur tulis lama

**Gejala (ditemukan audit):** Program Kerja memakai `officers.division_id` sebagai hak akses, padahal mengubah divisi
pengurus boleh dilakukan siapa pun yang punya izin modul Pengurus — termasuk memindahkan diri sendiri.

**Aturan:** setiap kali sebuah kolom yang sudah ada dijadikan dasar akses, telusuri SEMUA aksi yang menulis kolom itu
dan beri penjaga setara pemberian akses.

## [2026-12-29] Tiga jebakan yang hanya terlihat lewat uji ujung-ke-ujung

1. **Elemen yang muncul saat fokus dan hilang saat blur menelan klik pertama.** Baris alat `RichField`
   (`hidden group-focus-within:block`) lenyap saat tombol di bawahnya ditekan; isi melompat, lepasan klik jatuh di
   luar tombol. Pencegahan: tutup dengan penundaan (`delay-500`), jangan `hidden` seketika.
2. **`fieldset` tidak menyusut di bawah lebar isinya** (`min-width: min-content`). Editor selebar kertas membuat
   formulir bisa digeser menyamping di HP. Pencegahan: `fieldset` pembungkus selalu `min-w-0`.
3. **Mode dev menyertakan hasil query mentah di payload halaman** (data debug React), termasuk baris yang kemudian
   ditolak izinnya. Di build produksi tidak ada. Pencegahan: uji kebocoran data hanya sahih di build produksi.

## [2027-01-01] File "use server" tidak boleh mengekspor ulang tipe
`export type { X }` di file aksi membuat server dev (Turbopack) gagal: "Export X doesn't exist in target module" —
muncul sebagai layar merah di halaman mana pun. `bun run build` dan type-check tetap lulus. Impor tipe langsung dari asalnya.

## [2027-01-01] Menyembunyikan data di dokumen beku: tandai SEMUA tempatnya, uji dengan data nyata
PDF laporan final membuang lampiran daftar surat untuk pembaca tanpa akses, tetapi tabel nama lawan surat di bab rekap
tertinggal. Uji hanya mencari judul lampiran, jadi lolos. **Aturan:** uji penyembunyian data dengan nilai unik yang
memang ada di data (nama contoh), lalu pastikan nilai itu tidak muncul di mana pun; jangan cukup memeriksa judul bagian.

## [2027-01-01] Jenis file kiriman browser dipakai sebagai `Content-Type` saat menyajikan

Aksi simpan Dokumen menerima `mimeType` dari browser dan rute file mengirimnya apa adanya, `inline`, di domain aplikasi:
pengurus bisa menyimpan halaman berskrip. **Aturan:** jenis, ukuran, dan nama file diambil server dari `media`; rute
penyaji memakai daftar putih jenis + `nosniff`, selain PDF diunduh; isi file dicocokkan dengan tanda awalnya saat unggah.
Catatan: file "internal" di bucket publik tidak benar-benar privat (rencana di `docs/arsitektur-document.md`).

## [2027-01-01] PDF berfont web macet bila dijalankan dengan Bun

**Gejala:** skrip uji yang memanggil Playwright `page.pdf()` berturut-turut dengan font web berhenti selamanya pada
putaran ketiga. Dengan Node lancar; tanpa font web, Bun juga lancar.
**Aturan:** kode yang membuat PDF diuji dengan Node (bundel `Bun.build --target=node`). Produksi aman karena `next start`
berjalan dengan Node; jangan menjalankannya dengan `bun --bun`.

## [2027-01-01] Daftar pilihan yang ditulis ulang di banyak tempat

Font punya 7 daftar terpisah; akibatnya pilihan di satu layar tidak termuat di layar lain (Geist tidak pernah dimuat).
**Aturan:** satu katalog (`lib/fonts.ts`); form, website, editor, dan PDF membaca dari sana.
