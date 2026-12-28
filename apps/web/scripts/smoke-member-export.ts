// Smoke Export Anggota — HANYA DB lokal, hanya membaca (tidak menulis apa pun).
// Jalankan di apps/web: bun run --preload ./scripts/stub-server-only.ts scripts/smoke-member-export.ts
import * as XLSX from "xlsx";
import { eq } from "drizzle-orm";
import { db, tenants, tenantMemberships, createTenantDb } from "@jalajogja/db";
import { availableExportGroups, EXPORT_GROUPS } from "../lib/member-export-columns";
import { buildMemberExport } from "../lib/member-export.server";
import { getPendingMembers } from "../lib/member-pending.server";
import { getEnabledEkosistemModules } from "../lib/ekosistem-modules.server";

if (!/@(localhost|127\.0\.0\.1)[:/]/.test(process.env.DATABASE_URL ?? "")) throw new Error("Hanya untuk database lokal.");

let failed = 0;
const check = (ok: boolean, label: string) => { console.log(`${ok ? "ok" : "GAGAL"}  ${label}`); if (!ok) failed++; };

const off = availableExportGroups(false, { usaha: false, pesantren: false, profesional: false });
check(!off.some((g) => ["usaha", "pesantren", "profesional"].includes(g.sheet)), "modul nonaktif tidak bisa diekspor");
check(!off.flatMap((g) => g.columns).some((c) => c.key === "nomorForum"), "nomor forum hanya untuk forum");
check(!EXPORT_GROUPS.flatMap((g) => g.columns).some((c) => c.sensitive && c.checked), "kolom sensitif tidak tercentang dari awal");

for (const tenant of await db.select().from(tenants)) {
  const memberships = await db.select({ id: tenantMemberships.memberId }).from(tenantMemberships).where(eq(tenantMemberships.tenantId, tenant.id));
  const pending = await getPendingMembers(tenant.id, tenant.tenantType, tenant.slug);
  const modules = await getEnabledEkosistemModules(createTenantDb(tenant.slug));
  const groups = availableExportGroups(tenant.tenantType === "forum", modules);
  const base = { tenantId: tenant.id, tenantType: tenant.tenantType, slug: tenant.slug, groups };

  const small = await buildMemberExport({ ...base, columns: ["nama", "hp"] });
  const smallBook = XLSX.read(small.buffer);
  const table = XLSX.utils.sheet_to_json<string[]>(smallBook.Sheets["Anggota"]!, { header: 1 });
  check(small.rowCount === memberships.length - pending.length, `${tenant.slug}: ${small.rowCount} baris = anggota tenant tanpa pending`);
  check(smallBook.SheetNames.join() === "Anggota" && table[0]!.join() === "No,Nama,No HP", `${tenant.slug}: hanya kolom yang dipilih`);

  const all = await buildMemberExport({ ...base, columns: groups.flatMap((g) => g.columns.map((c) => c.key)) });
  const book = XLSX.read(all.buffer);
  const people = XLSX.utils.sheet_to_json<Record<string, unknown>>(book.Sheets["Anggota"]!);
  check(people.length === small.rowCount && book.SheetNames.length === new Set(groups.map((g) => g.sheet)).size, `${tenant.slug}: semua sheet terbentuk (${book.SheetNames.join(", ")})`);
  check(!people.some((p) => String(p["NIK"] ?? "").length > 20), `${tenant.slug}: NIK terbaca, bukan sandi`);
}

console.log(failed ? `${failed} GAGAL` : "semua lolos");
process.exit(failed ? 1 : 0);
