/**
 * Program Kerja ujung-ke-ujung: tiga akun sungguhan (Owner, anggota Humas, anggota Dana). DB LOKAL saja;
 * membuat lalu menghapus tenant "e2eproker". Perlu server build produksi (mode dev menyertakan data debug):
 *   bun run build && bun run start --port 6210   (BETTER_AUTH_URL=http://localhost:6210)
 *   E2E_BASE=http://localhost:6210 bun run --preload ./scripts/stub-server-only.ts scripts/e2e-work-program.ts
 * Login dibatasi per IP: jalankan ulang server bila muncul "login 429".
 */
import { writeFile, mkdir } from "node:fs/promises";
import { tmpdir } from "node:os";
import { DeleteBucketCommand, DeleteObjectCommand, ListObjectsV2Command } from "@aws-sdk/client-s3";
import { chromium, type Page, type BrowserContext } from "playwright";
import { eq, sql } from "drizzle-orm";
import { hashPassword } from "better-auth/crypto";
import { db, createTenantDb, createTenantSchemaInDb, members, tenants } from "@jalajogja/db";
import { privateBucket, s3, tenantBucket } from "@/lib/minio";
import { moveProgram } from "@/lib/work-program-flow.server";
import { createTerm } from "@/lib/officer-term.server";
import { programScope } from "@/lib/work-program-access.server";
import { saveProgram } from "@/lib/work-program-data.server";

if (!/localhost|127\.0\.0\.1/.test(process.env.DATABASE_URL ?? "")) throw new Error("Hanya untuk DB lokal.");
const BASE = process.env.E2E_BASE ?? "http://localhost:6202", SLUG = "e2eproker";
const SHOTS = process.env.E2E_SHOTS ?? `${tmpdir()}/e2e-proker`;
await mkdir(SHOTS, { recursive: true });
const password = crypto.randomUUID();
let ok = 0, fail = 0;
const check = (name: string, cond: boolean, extra = "") => { cond ? ok++ : fail++; console.log(`${cond ? "  ok " : "GAGAL"} ${name} ${cond ? "" : extra}`); };
const step = async (name: string, run: () => Promise<boolean | void>) => {
  try { check(name, (await run()) !== false); } catch (e) { check(name, false, String((e as Error).message).split("\n").slice(0, 4).join(" | ")); }
};
const memberIds: string[] = [], userIds: string[] = [];
const serverErrors: string[] = [];

async function account(key: string) {
  const id = `${SLUG}-${key}-${crypto.randomUUID()}`, email = `${SLUG}-${key}@example.test`;
  await db.execute(sql`INSERT INTO public."user" (id, name, email, email_verified, created_at, updated_at) VALUES (${id}, ${`E2E ${key}`}, ${email}, true, now(), now())`);
  await db.execute(sql`INSERT INTO public.account (id, account_id, provider_id, user_id, password, created_at, updated_at) VALUES (${id}, ${id}, 'credential', ${id}, ${await hashPassword(password)}, now(), now())`);
  userIds.push(id);
  return { id, email };
}

const browser = await chromium.launch();
async function login(email: string, mobile = false) {
  const context = await browser.newContext({ viewport: mobile ? { width: 390, height: 844 } : { width: 1440, height: 900 } });
  const page = await context.newPage();
  page.setDefaultTimeout(60_000);
  await page.goto(`${BASE}/app/login`, { waitUntil: "networkidle" });
  const status = await page.evaluate(async (data) => (await fetch("/api/auth/sign-in/email", {
    method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(data),
  })).status, { email, password });
  if (status !== 200) throw new Error(`login ${status}`);
  page.on("response", (r) => { if (r.status() >= 500) serverErrors.push(`${r.status()} ${r.url()}`); });
  page.on("pageerror", (e) => serverErrors.push(`js: ${e.message.slice(0, 150)}`));
  return page;
}
/** Permintaan dengan sesi halaman itu; hasilnya status dan isi. */
const call = async (page: Page, url: string, upload?: { base64: string; name: string; type: string }) => {
  const res = await page.evaluate(async ({ url, upload }) => {
    let init: RequestInit | undefined;
    if (upload) {
      const bytes = Uint8Array.from(atob(upload.base64), (c) => c.charCodeAt(0));
      const form = new FormData(); form.set("file", new Blob([bytes], { type: upload.type }), upload.name);
      init = { method: "POST", body: form };
    }
    const r = await fetch(url, init);
    const buf = new Uint8Array(await r.arrayBuffer());
    let bin = ""; for (let i = 0; i < buf.length; i += 0x8000) bin += String.fromCharCode(...buf.subarray(i, i + 0x8000));
    return { status: r.status, base64: btoa(bin) };
  }, { url, upload });
  return { status: res.status, body: Buffer.from(res.base64, "base64") };
};
const go = async (page: Page, path: string) => { const r = await page.goto(`${BASE}/app/${SLUG}${path}`, { waitUntil: "networkidle" }); return r?.status(); };
const body = (page: Page) => page.locator("body").innerText();
const toast = (page: Page, text: string) => page.getByText(text, { exact: false }).first().waitFor();
const pick = async (page: Page, placeholder: string, option: string) => {
  await page.getByRole("combobox").filter({ hasText: placeholder }).first().click();
  await page.getByRole("option", { name: option }).first().click();
};
const noOverflow = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1
  && (document.querySelector("main")?.scrollWidth ?? 0) <= (document.querySelector("main")?.clientWidth ?? 0) + 1);

try {
  const [tenant] = await db.insert(tenants).values({ slug: SLUG, name: "E2E Proker", tenantType: "forum" }).returning({ id: tenants.id });
  await createTenantSchemaInDb(db, SLUG);
  const tc = createTenantDb(SLUG);
  const { db: tdb, schema } = tc;
  const termId = await createTerm(tc, { name: "Masa E2E", startDate: "2026-01-01", endDate: "2029-12-31" });
  await tdb.update(schema.officerTerms).set({ status: "active" }).where(eq(schema.officerTerms.id, termId));
  const division = async (name: string) => (await tdb.insert(schema.divisions).values({ termId, name }).returning({ id: schema.divisions.id }))[0]!.id;
  const humas = await division("Humas"), dana = await division("Dana");

  const person = async (key: string, role: string, divisionId: string | null | undefined) => {
    const a = await account(key);
    const [m] = await db.insert(members).values({ name: `E2E ${key}`, betterAuthUserId: a.id }).returning({ id: members.id });
    memberIds.push(m!.id);
    await db.execute(sql`INSERT INTO public.tenant_memberships (tenant_id, member_id, status, membership_type) VALUES (${tenant!.id}, ${m!.id}, 'active', 'forum')`);
    const [u] = await tdb.insert(schema.users).values({ betterAuthUserId: a.id, memberId: m!.id, role: role as never }).returning({ id: schema.users.id });
    let officerId = "";
    if (divisionId !== undefined) {
      officerId = (await tdb.insert(schema.officers).values({ termId, memberId: m!.id, divisionId, position: "Koordinator", periodStart: "2026-01-01" })
        .returning({ id: schema.officers.id }))[0]!.id;
    }
    return { ...a, memberId: m!.id, userId: u!.id, officerId, role };
  };
  const ketuaU = await person("ketua", "owner", undefined);
  const humasU = await person("humas", "divisi", humas);
  const danaU = await person("dana", "divisi", dana);

  const create = async (who: typeof humasU, divisionId: string, title: string) => {
    const res = await saveProgram(tc, await programScope(tc, { role: who.role, memberId: who.memberId }), who.userId, null, {
      termId, divisionId, program: 1, year: 2026, title, priority: "sedang", background: "", objective: "Tujuan uji",
      audience: "Anggota", target: "30 hadir", steps: "", startMonth: "2026-10", endMonth: "2026-12", timeNote: "",
      frequency: "3", location: "Aula", picOfficerId: who.officerId, picText: "", budget: { kas: "750000" }, risks: "", notes: "",
    });
    if (!res.success) throw new Error(res.error);
    return res.id;
  };
  const humasId = await create(humasU, humas, "Temu Humas");
  const spareId = await create(humasU, humas, "Draf Hapus");
  const danaId = await create(danaU, dana, "Rahasia Dana");

  // ── Anggota divisi Humas ──
  const h = await login(humasU.email);
  await step("divisi: daftar hanya miliknya", async () => { await go(h, "/program-kerja"); const t = await body(h); return t.includes("Temu Humas") && !t.includes("Rahasia Dana"); });
  await step("divisi: program divisi lain tidak ditemukan", async () => (await go(h, `/program-kerja/${danaId}`)) === 404 || (await body(h)).includes("404"));
  await step("divisi: halaman ubah divisi lain tidak ditemukan", async () => { await go(h, `/program-kerja/${danaId}/ubah`); return !(await h.content()).includes("Rahasia Dana"); });
  await step("divisi: ubah draf lalu simpan", async () => {
    await go(h, `/program-kerja/${humasId}/ubah`);
    await h.locator('input[value="Temu Humas"]').fill("Temu Humas Bulanan");
    await h.getByRole("button", { name: "Simpan" }).click();
    await h.waitForURL(`**/program-kerja/${humasId}`);
    await h.getByRole("heading", { name: "Temu Humas Bulanan" }).waitFor();
  });
  await step("divisi: hapus draf", async () => {
    await go(h, `/program-kerja/${spareId}`);
    await h.getByRole("button", { name: "Hapus", exact: true }).click();
    await h.getByRole("button", { name: "Ya, hapus" }).click();
    await h.waitForURL((u) => u.pathname.endsWith("/program-kerja"));
    await h.waitForLoadState("networkidle");
    return !(await body(h)).includes("Draf Hapus");
  });
  await step("divisi: ajukan", async () => {
    await go(h, `/program-kerja/${humasId}`);
    await h.getByRole("button", { name: "Ajukan", exact: true }).click();
    await h.getByText("Diajukan", { exact: true }).first().waitFor();
    return (await h.getByRole("button", { name: "Sahkan" }).count()) === 0;
  });

  // ── Ketua ──
  const k = await login(ketuaU.email);
  await step("ketua: melihat semua divisi", async () => { await go(k, "/program-kerja"); const t = await body(k); return t.includes("Rahasia Dana") && t.includes("Temu Humas Bulanan"); });
  await step("ketua: sahkan", async () => {
    await go(k, `/program-kerja/${humasId}`);
    await k.getByRole("button", { name: "Sahkan", exact: true }).click();
    await k.getByText("Disahkan", { exact: true }).first().waitFor();
  });

  // ── Pelaksanaan oleh divisi ──
  const png = await h.screenshot({ clip: { x: 0, y: 0, width: 600, height: 400 } });
  let reportUrl = "", fileUrl = "";
  await step("divisi: simpan laporan pelaksanaan dengan foto", async () => {
    await go(h, `/program-kerja/${humasId}/pelaksanaan/baru`);
    await h.getByLabel(/^Tanggal/).fill("2026-11-15");
    await h.getByLabel(/^Jumlah hadir/).fill("41");
    await h.locator('[aria-label="Capaian"]').fill("Berjalan lancar E2E");
    // Klik pertama sesudah mengetik di editor harus langsung membuka pilihan
    await pick(h, "Pilih...", "Target tercapai");
    await h.getByLabel(/^Kas Organisasi/).fill("500000");
    await h.locator('input[type=file][accept^="image"]').setInputFiles({ name: "foto.png", mimeType: "image/png", buffer: png });
    await h.getByText("Foto (1/12)").waitFor();
    await h.getByRole("button", { name: "Simpan" }).click();
    await h.waitForURL(/pelaksanaan\/[0-9a-f-]{36}$/);
    reportUrl = new URL(h.url()).pathname.replace(`/app/${SLUG}`, "");
  });
  await step("divisi: foto tersimpan setelah dimuat ulang", async () => { await go(h, reportUrl); return (await h.getByText("Foto (1/12)").count()) === 1; });
  await step("divisi: unggah berkas dan unduh", async () => {
    await h.locator('input[type=file][accept^=".pdf"]').setInputFiles({ name: "laporan e2e.pdf", mimeType: "application/pdf", buffer: Buffer.from("%PDF-1.4\n%%EOF") });
    const link = h.getByRole("link", { name: "laporan e2e.pdf" });
    await link.waitFor();
    fileUrl = (await link.getAttribute("href"))!;
    return (await call(h, fileUrl)).status === 200;
  });
  await step("divisi: tambah catatan evaluasi", async () => {
    await go(h, `/program-kerja/${humasId}`);
    await h.getByLabel("Tanggal rapat").fill("2026-12-01");
    await h.getByLabel("Catatan evaluasi").fill("Perlu publikasi lebih awal");
    await h.getByLabel("Tindak lanjut").fill("Buat poster");
    await h.getByRole("button", { name: "Tambah catatan" }).click();
    await h.getByText("Perlu publikasi lebih awal", { exact: true }).waitFor();
    return (await h.getByText("Tunda atau Batalkan").count()) === 0 && (await h.getByText("Kegiatan yang Sudah Ada").count()) === 0;
  });
  await step("divisi: halaman evaluasi", async () => {
    await go(h, "/program-kerja/evaluasi"); const t = await body(h);
    return t.includes("Temu Humas Bulanan") && t.includes("Rp 500.000") && !t.includes("Rahasia Dana");
  });
  for (const jenis of ["matriks", "evaluasi"]) {
    await step(`divisi: PDF ${jenis}`, async () => {
      const r = await call(h, `/api/work-programs/pdf?slug=${SLUG}&periode=${termId}&jenis=${jenis}`);
      await writeFile(`${SHOTS}/e2e-${jenis}.pdf`, r.body);
      return r.status === 200 && r.body.subarray(0, 4).toString() === "%PDF";
    });
  }

  // ── Divisi Dana tidak boleh menyentuh milik Humas ──
  const d = await login(danaU.email);
  await step("divisi lain: program Humas tidak terlihat", async () => { await go(d, `/program-kerja/${humasId}`); return !(await d.content()).includes("Temu Humas"); });
  await step("divisi lain: laporan Humas tidak terlihat", async () => { await go(d, reportUrl); return !(await d.content()).includes("Berjalan lancar E2E"); });
  await step("divisi lain: berkas tidak bisa diunduh", async () => (await call(d, fileUrl)).status === 404);
  await step("divisi lain: unggah ditolak", async () => {
    const r = await call(d, `/api/work-programs/${humasId}/photos?slug=${SLUG}`, { base64: png.toString("base64"), name: "a.png", type: "image/png" });
    return r.status === 403;
  });
  await step("tanpa login: PDF ditolak", async () => {
    const anon = await browser.newContext();
    const page = await anon.newPage();
    await page.goto(`${BASE}/app/login`, { waitUntil: "networkidle" });
    const r = await call(page, `/api/work-programs/pdf?slug=${SLUG}&periode=${termId}`);
    return r.body.subarray(0, 4).toString() !== "%PDF";
  });

  // ── Ketua: tautkan kegiatan lama, tunda, lanjutkan, verifikasi, Laporan Tahunan ──
  await tdb.insert(schema.activities).values({ kind: "kegiatan", program: 1, title: "Silaturahim Lama", startDate: "2026-10-05", participants: 12 });
  await step("ketua: tautkan kegiatan lama", async () => {
    await go(k, `/program-kerja/${humasId}`);
    await pick(k, "Tautkan kegiatan", "Silaturahim Lama");
    await toast(k, "Kegiatan ditautkan");
    await k.getByText("Laporan Pelaksanaan (2 dari 3)").waitFor();
  });
  await step("ketua: tunda lalu lanjutkan", async () => {
    await k.getByLabel("Alasan").fill("Menunggu dana");
    await k.getByRole("button", { name: "Tunda" }).click();
    await k.getByRole("button", { name: "Lanjutkan program" }).click();
    await k.getByRole("button", { name: "Tunda" }).waitFor();
  });
  await step("ketua: verifikasi laporan", async () => {
    await go(k, reportUrl);
    await k.getByRole("button", { name: "Verifikasi", exact: true }).click();
    await k.getByRole("button", { name: "Cabut verifikasi" }).waitFor();
  });
  await step("ketua: ringkasan periode menampilkan pelaksanaan", async () => { await go(k, `/pengurus/periode/${termId}`); return (await body(k)).includes("terlaksana 2 dari 3"); });
  await step("ketua: PDF Laporan Tahunan memuat kegiatan program", async () => {
    const [report] = await tdb.insert(schema.annualReports).values({ year: 2026, periodStart: "2026-01-01", periodEnd: "2026-12-31", createdBy: ketuaU.userId }).returning({ id: schema.annualReports.id });
    const r = await call(k, `/api/reports/${report!.id}/pdf?slug=${SLUG}`);
    await writeFile(`${SHOTS}/e2e-tahunan.pdf`, r.body);
    await go(k, `/laporan/${report!.id}`);
    return r.status === 200 && r.body.subarray(0, 4).toString() === "%PDF" && (await body(k)).includes("Silaturahim Lama");
  });

  await step("ketua: isi lampiran keuangan lewat layar", async () => {
    const [report] = await tdb.select({ id: schema.annualReports.id }).from(schema.annualReports);
    await go(k, `/laporan/${report!.id}?tab=administrasi`);
    await k.getByLabel("Saldo Awal Tahun").fill("57041577");
    await k.getByRole("button", { name: "Tambah rincian pemasukan" }).click();
    await k.getByLabel("Rincian Pemasukan: uraian").fill("Pembayaran booth Expo");
    await k.locator('[data-field="Rincian Pemasukan: kategori"]').getByRole("combobox").click();
    await k.getByRole("option", { name: "Usaha/kegiatan organisasi" }).click();
    await k.getByLabel("Rincian Pemasukan: jumlah").fill("602370017");
    await k.getByLabel("Januari 2026: pemasukan").fill("5526321");
    await k.getByLabel("Januari 2026: pengeluaran").fill("714124");
    await k.getByRole("button", { name: "Simpan", exact: true }).click();
    await toast(k, "Tersimpan");
    await go(k, `/laporan/${report!.id}?tab=administrasi`);
    const kept = await k.getByLabel("Rincian Pemasukan: uraian").inputValue();
    const computed = await k.getByLabel("Usaha/kegiatan organisasi", { exact: true }).inputValue();
    await k.screenshot({ path: `${SHOTS}/e2e-lampiran-form.png`, fullPage: true });
    const r = await call(k, `/api/reports/${report!.id}/pdf?slug=${SLUG}`);
    await writeFile(`${SHOTS}/e2e-tahunan.pdf`, r.body);
    return kept === "Pembayaran booth Expo" && computed === "602.370.017" && (await body(k)).includes("61.853.774") && r.status === 200;
  });

  // ── Hierarki (ADR-0014): Ketua Umum → Ketua 1 → Humas; akun Dana dipakai sebagai Ketua 2 lalu Ketua 1 ──
  const top = await division("Ketua Umum"), k1 = await division("Ketua 1"), k2 = await division("Ketua 2");
  const nextId = await create(humasU, humas, "Temu Atasan");
  const moved = await moveProgram(tc, await programScope(tc, { role: "divisi", memberId: humasU.memberId }), { id: humasU.userId, name: "Humas" }, [nextId], "submit", "");
  if (!moved.success) throw new Error(moved.error);

  const editDivision = async (name: string) => {
    await go(k, `/pengurus/periode/${termId}/divisi`);
    await k.locator("div.divide-y > div").filter({ has: k.locator("p", { hasText: new RegExp(`^${name}$`) }) }).locator("button:has(svg.lucide-pencil)").click();
    await k.getByRole("combobox").first().click();
  };
  for (const [child, parent, id, parentId] of [["Ketua 1", "Ketua Umum", k1, top], ["Ketua 2", "Ketua Umum", k2, top], ["Humas", "Ketua 1", humas, k1]] as const) {
    await step(`induk: ${child} di bawah ${parent}`, async () => {
      await editDivision(child);
      await k.getByRole("option", { name: parent }).click();
      await k.getByRole("button", { name: "Simpan" }).click();
      await k.getByRole("button", { name: "Tambah Divisi" }).waitFor();
      const [row] = await tdb.select({ parentId: schema.divisions.parentId }).from(schema.divisions).where(eq(schema.divisions.id, id));
      return row?.parentId === parentId;
    });
  }
  await step("induk: bawahan tidak ditawarkan sebagai induk", async () => {
    await editDivision("Ketua 1");
    const options = (await k.getByRole("option").allInnerTexts()).join("|");
    return options.includes("Ketua Umum") && !options.includes("Humas") && !options.includes("Ketua 1");
  });

  const danaAs = async (divisionId: string) => {
    await tdb.update(schema.users).set({ role: "ketua" }).where(eq(schema.users.id, danaU.userId));
    await tdb.update(schema.officers).set({ divisionId }).where(eq(schema.officers.id, danaU.officerId));
  };
  await step("Ketua 2: melihat, tanpa tombol sahkan", async () => {
    await danaAs(k2);
    await go(d, `/program-kerja/${nextId}`);
    return (await body(d)).includes("Temu Atasan") && (await d.getByRole("button", { name: "Sahkan" }).count()) === 0;
  });
  await step("Ketua 1: mengesahkan bawahannya", async () => {
    await danaAs(k1);
    await go(d, `/program-kerja/${nextId}`);
    await d.getByText("Menunggu pengesahan Ketua 1").waitFor();
    await d.getByRole("button", { name: "Sahkan" }).click();
    await d.getByRole("button", { name: "Buka revisi" }).waitFor();
  });

  // ── Periode dari tanggal (ADR-0015): periode lama tidak menimpa yang berjalan ──
  const termStatus = async () => Object.fromEntries((await tdb.select().from(schema.officerTerms)).map((t) => [t.name, t.status]));
  const fillTerm = async (name: string, from: string, to: string) => {
    await go(k, "/pengurus/periode/baru");
    await k.getByPlaceholder("mis. Periode 2027–2029").fill(name);
    await k.locator('input[type="date"]').nth(0).fill(from);
    await k.locator('input[type="date"]').nth(1).fill(to);
    await k.getByRole("button", { name: "Buat periode" }).click();
  };
  await step("periode: tanggal bertumpuk ditolak", async () => {
    await fillTerm("Bertumpuk", "2025-06-01", "2027-06-01");
    await k.getByRole("button", { name: "Ya, simpan" }).click();
    await toast(k, "bertumpuk dengan");
    return !("Bertumpuk" in (await termStatus()));
  });
  await step("periode: yang lama jadi arsip, yang berjalan tetap aktif", async () => {
    await fillTerm("Masa Lama", "2019-01-01", "2024-12-31");
    await k.waitForURL("**/pengurus?term=*");
    const now = await termStatus();
    return now["Masa Lama"] === "closed" && now["Masa E2E"] === "active";
  });
  const oldId = (await tdb.select().from(schema.officerTerms).where(eq(schema.officerTerms.name, "Masa Lama")))[0]!.id;
  await step("periode: arsip tanpa tombol aktifkan, bisa ditambah divisi", async () => {
    await go(k, `/pengurus/periode/${oldId}/atur`);
    await k.getByRole("button", { name: "Simpan" }).waitFor();
    const noActivate = (await k.getByRole("button", { name: /Aktifkan|Tutup periode/ }).count()) === 0;
    await go(k, `/pengurus/periode/${oldId}/divisi`);
    await k.getByRole("button", { name: "Tambah Divisi" }).click();
    await k.getByPlaceholder("mis. Bidang Kaderisasi").fill("Bidang Lama");
    await k.getByRole("button", { name: "Simpan" }).click();
    await k.getByRole("button", { name: "Tambah Divisi" }).waitFor();
    const rows = await tdb.select().from(schema.divisions).where(eq(schema.divisions.termId, oldId));
    return noActivate && rows.length === 1;
  });
  await step("periode: form tambah pengurus arsip terbuka", async () => {
    await go(k, `/pengurus/new?term=${oldId}`);
    return k.url().includes("/pengurus/new") && (await body(k)).includes("Jabatan");
  });

  await step("sejarah: catat ketua lama nama saja", async () => {
    await go(k, `/pengurus?term=${oldId}`);
    await k.getByRole("button", { name: "Tambah Nama" }).click();
    await k.getByLabel("Nama *").fill("Haji Fulan Lama");
    await k.getByLabel("Jabatan *").fill("Ketua Umum");
    await k.getByRole("button", { name: "Simpan" }).click();
    await toast(k, "Tersimpan.");
    return (await tdb.select().from(schema.officerHistory).where(eq(schema.officerHistory.termId, oldId))).length === 1;
  });
  await step("sejarah: tahun berdiri", async () => {
    await go(k, "/pengurus/periode");
    await k.getByPlaceholder("mis. 2009").fill("2009");
    await k.getByRole("button", { name: "Simpan" }).click();
    await toast(k, "Tahun berdiri disimpan.");
    return true;
  });
  await step("sejarah: halaman publik menampilkan ketua dari masa ke masa", async () => {
    const res = await d.goto(`${BASE}/${SLUG}/susunan-pengurus/sejarah`);
    const text = await body(d);
    await d.screenshot({ path: `${process.env.E2E_SHOTS}/sejarah.png`, fullPage: true });
    return res!.status() === 200 && text.includes("Haji Fulan Lama") && text.includes("berdiri sejak 2009") && (await d.locator("h1").count()) === 1;
  });
  await step("sejarah: susunan periode lama memuat nama itu", async () => {
    // Pengunjung tanpa login: pengurus yang belum lengkap datanya mendapat popup onboarding yang menutupi halaman
    const guest = await browser.newPage();
    await guest.goto(`${BASE}/${SLUG}/susunan-pengurus/sejarah`, { waitUntil: "networkidle" });
    await guest.locator('a[href$="/susunan-pengurus/2019-2024"]').click();
    await guest.waitForURL("**/susunan-pengurus/2019-2024");
    const found = (await body(guest)).includes("Haji Fulan Lama");
    await guest.close();
    return found;
  });

  const editDates = async (id: string, from: string, to: string) => {
    await go(d, `/pengurus/periode/${id}/atur`);
    await d.locator('input[type="date"]').nth(0).fill(from);
    await d.locator('input[type="date"]').nth(1).fill(to);
    await d.getByRole("button", { name: "Simpan" }).click();
    const sure = d.getByRole("button", { name: "Ya, simpan" });
    if (await sure.count()) await sure.click();
  };
  await step("periode: bukan owner tidak bisa memberlakukan arsip", async () => {
    await editDates(oldId, "2019-01-01", "2027-12-31");
    await toast(d, "Hanya owner yang bisa memberlakukan");
    return (await termStatus())["Masa Lama"] === "closed";
  });
  await step("periode: yang berjalan tidak bisa dipindah ke masa depan", async () => {
    await editDates(termId, "2099-01-01", "2103-12-31");
    await toast(d, "tidak bisa dipindah ke masa depan");
    return (await termStatus())["Masa E2E"] === "active";
  });

  // ── HP 390px ──
  // Sesi Ketua dipakai ulang: login dibatasi per IP
  const reuse = async (mobile: boolean) => {
    const context = await browser.newContext({ viewport: mobile ? { width: 390, height: 844 } : { width: 1440, height: 900 }, storageState: await k.context().storageState() });
    const page = await context.newPage(); page.setDefaultTimeout(60_000); return page;
  };
  const m = await reuse(true);
  for (const [name, path] of [["daftar", "/program-kerja"], ["detail", `/program-kerja/${humasId}`], ["form", `/program-kerja/${danaId}/ubah`], ["laporan", reportUrl], ["evaluasi", "/program-kerja/evaluasi"], ["laporan-baru", `/program-kerja/${humasId}/pelaksanaan/baru`], ["kegiatan-tahunan", "KEGIATAN"], ["divisi", `/pengurus/periode/${termId}/divisi`]] as const) {
    await step(`HP: ${name} tanpa geser menyamping`, async () => {
      if (path === "KEGIATAN") {
        const [r] = await tdb.select({ id: schema.annualReports.id }).from(schema.annualReports).limit(1);
        const [a] = await tdb.select({ id: schema.activities.id }).from(schema.activities).limit(1);
        await go(m, `/laporan/${r!.id}/kegiatan/${a!.id}`);
      } else await go(m, path);
      await m.screenshot({ path: `${SHOTS}/e2e-hp-${name}.png`, fullPage: true });
      return noOverflow(m);
    });
  }
  const wide = await reuse(false);
  await go(wide, "/program-kerja/evaluasi"); await wide.screenshot({ path: `${SHOTS}/e2e-evaluasi.png` });
  await go(wide, `/program-kerja/${humasId}`); await wide.screenshot({ path: `${SHOTS}/e2e-detail.png`, fullPage: true });

  check("tidak ada error server/JS", serverErrors.length === 0, serverErrors.slice(0, 5).join(" ; "));
} finally {
  await browser.close();
  for (const Bucket of [tenantBucket(SLUG), privateBucket(SLUG)]) {
    const list = await s3.send(new ListObjectsV2Command({ Bucket })).catch(() => null);
    for (const o of list?.Contents ?? []) await s3.send(new DeleteObjectCommand({ Bucket, Key: o.Key! }));
    if (list) await s3.send(new DeleteBucketCommand({ Bucket }));
  }
  await db.execute(sql.raw(`DROP SCHEMA IF EXISTS "tenant_${SLUG}" CASCADE`));
  await db.delete(tenants).where(eq(tenants.slug, SLUG));
  for (const id of memberIds) {
    await db.execute(sql`DELETE FROM public.tenant_memberships WHERE member_id = ${id}`);
    await db.delete(members).where(eq(members.id, id));
  }
  await db.execute(sql`DELETE FROM public."user" WHERE id LIKE 'e2eproker-%'`);
}
console.log(`\n${ok} ok, ${fail} gagal`);
process.exit(fail ? 1 : 0);
