// Regresi dokumentasi surat (docs/rencana-surat-dokumentasi.md). HANYA DB lokal; data uji dihapus lagi.
// bun run --preload ./scripts/stub-server-only.ts scripts/smoke-letter-record.ts <slug-tenant>
import { eq, inArray } from "drizzle-orm";
import { createTenantDb } from "@jalajogja/db";
import { computeRecap, type RecapRow } from "@/lib/letter-recap";
import { loadLetterRecap } from "@/lib/letter-recap.server";
import { canSeeLetter, nextUnusedNumber } from "@/lib/letter-access.server";
import { getSuratScope } from "@/lib/permissions";

if (!/localhost|127\.0\.0\.1/.test(process.env.DATABASE_URL ?? "")) throw new Error("Hanya untuk DB lokal.");
const slug = process.argv[2] ?? "forcreator";
let failed = 0;
const check = (name: string, ok: boolean) => { if (!ok) failed++; console.log(ok ? "ok  " : "GAGAL", name); };

// Aturan hitung
const row = (id: string, o: Partial<RecapRow> = {}): RecapRow => ({
  id, parentId: null, type: "outgoing", status: "sent", letterDate: "2026-03-05", number: id, subject: id,
  sender: "Kami", recipient: "PT Maju", contactName: null, typeName: "Undangan", hasFile: false, isArchive: false, ...o,
});
const r = computeRecap([
  row("a"), row("b", { recipient: "  pt   maju " }), row("c", { status: "draft" }),
  row("d", { type: "incoming", status: "received", sender: "Dinas", isArchive: true, hasFile: true }),
  row("e", { status: "draft", recipient: "Umum" }), row("e1", { parentId: "e", recipient: "Budi" }),
  row("e2", { parentId: "e", recipient: "Sari", status: "draft" }),
  row("f", { letterDate: "2025-12-31" }), row("g", { status: "archived", recipient: "Lain", contactName: "PT Maju" }),
], "2026-01-01", "2026-12-31");
check("draf tidak dihitung", r.drafts.out === 1 && r.total.out === 4);
check("surat massal = 1 surat, penerimanya yang sudah terkirim saja",
  r.parties.some((p) => p.name === "Budi") && !r.parties.some((p) => p.name === "Sari" || p.name === "Umum"));
check("nama sama (huruf/spasi beda, atau dari Kontak) digabung", r.parties.find((p) => p.name.toLowerCase() === "pt maju")?.out === 3);
check("data lama surat masuk dihitung masuk", r.total.in === 1 && r.archived === 1);
check("tanpa dokumen", r.withoutFile === 4);
check("di luar periode tidak ikut", !r.letters.some((l) => l.subject === "f"));
check("12 bulan", r.months.length === 12 && r.months[2]!.out === 4);

// Database: kolom baru, penomoran melewati nomor terpakai, izin "Sendiri"
const tenant = createTenantDb(slug);
const { db, schema } = tenant;
const [user] = await db.select({ id: schema.users.id }).from(schema.users).limit(1);
const [contact] = await db.insert(schema.letterContacts).values({ name: "Kontak Uji Smoke" }).returning({ id: schema.letterContacts.id });
const ids: string[] = [];
try {
  const [a] = await db.insert(schema.letters).values({
    type: "outgoing", isArchive: true, status: "sent", contactId: contact!.id, subject: "Uji smoke", sender: "a",
    recipient: "b", letterDate: "1999-02-02", letterNumber: "UJI-1", createdBy: user!.id,
  }).returning({ id: schema.letters.id });
  ids.push(a!.id);
  const recap = await loadLetterRecap(tenant, "1999-01-01", "1999-12-31");
  check("rekap membaca Data Lama + nama Kontak", recap.total.out === 1 && recap.parties[0]?.name === "Kontak Uji Smoke");

  const number = await nextUnusedNumber(tenant, 1999, "outgoing", "UJI", (n) => `UJI-${n}`);
  check("nomor yang sudah dipakai dilewati", number === "UJI-2");

  const dup = await db.insert(schema.letters).values({
    type: "outgoing", isArchive: true, status: "sent", subject: "x", sender: "a", recipient: "b",
    letterDate: "1999-02-02", letterNumber: "UJI-1", createdBy: user!.id,
  }).then(() => false, (e) => /letters_number_unique/.test(String(e?.cause ?? e)));
  check("nomor kembar surat keluar ditolak", dup);

  const own = { tenantUser: { id: crypto.randomUUID(), role: "bendahara", memberId: null, customRole: null } };
  check("peran Sendiri bukan cakupan semua", getSuratScope(own.tenantUser as never) === "own");
  check("peran Sendiri tidak melihat Data Lama orang lain", !(await canSeeLetter(tenant, own as never, a!.id)));

  await db.delete(schema.letterContacts).where(eq(schema.letterContacts.id, contact!.id));
  const [after] = await db.select({ c: schema.letters.contactId }).from(schema.letters).where(eq(schema.letters.id, a!.id));
  check("hapus Kontak tidak menghapus surat", after?.c === null);
} finally {
  if (ids.length) await db.delete(schema.letters).where(inArray(schema.letters.id, ids));
  await db.delete(schema.letterContacts).where(eq(schema.letterContacts.id, contact!.id));
  await db.delete(schema.letterNumberSequences).where(eq(schema.letterNumberSequences.year, 1999));
}
console.log(failed ? `${failed} GAGAL` : "semua lolos");
process.exit(failed ? 1 : 0);
