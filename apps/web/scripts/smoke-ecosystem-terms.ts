// Uji kamus istilah sinergi (HANYA DB lokal): bun run --preload ./scripts/stub-server-only.ts scripts/smoke-ecosystem-terms.ts
import { eq, inArray } from "drizzle-orm";
import { db, members, memberBusinesses, ecosystemTerms } from "@jalajogja/db";
import { canonicalizeTerms, listTerms } from "@/lib/ecosystem-terms.server";
import { saveBusinesses } from "@/lib/member-data/collections.server";

if (!process.env.DATABASE_URL?.includes("@localhost")) throw new Error("Hanya untuk DB lokal.");
let failed = 0;
const check = (label: string, ok: boolean, detail?: unknown) => {
  console.log(`${ok ? "ok  " : "GAGAL"} ${label}`, ok ? "" : JSON.stringify(detail));
  if (!ok) failed++;
};
const NEW = "Smoke Istilah Baru";

const a = await canonicalizeTerms(["web designer", "  WEB   DESIGN ", "bikin web", "PPAT", "", 5, NEW]);
check("sinonim & beda huruf jadi satu nama resmi", JSON.stringify(a) === JSON.stringify(["Web Design", "Notaris", NEW]), a);
check("bukan array → kosong", (await canonicalizeTerms("Notaris")).length === 0);
check("dibatasi 30 istilah & 60 huruf", (await canonicalizeTerms([..."x".repeat(40)].map(() => "Notaris"))).length === 1);
const again = await canonicalizeTerms([NEW.toUpperCase()]);
check("usulan tidak tercatat dua kali", again[0] === NEW, again);

const [member] = await db.insert(members).values({ name: "Smoke Sinergi" }).returning({ id: members.id });
try {
  await saveBusinesses(member.id, [{ name: "Smoke Usaha", category: "Jasa", sector: "Kreatif", offeredTags: ["desain web"], neededTags: ["akta"] }]);
  const [row] = await db.select().from(memberBusinesses).where(eq(memberBusinesses.memberId, member.id));
  check("tersimpan sebagai nama resmi", row.offeredTags[0] === "Web Design" && row.neededTags[0] === "Notaris", row);
  const list = await listTerms();
  const web = list.find((t) => t.name === "Web Design");
  check("daftar saran memuat jumlah pemakaian", !!web && web.offers >= 1, web);
  check("usulan yang tak dipakai entri tidak tampil", !list.some((t) => t.name === NEW));
} finally {
  await db.delete(members).where(eq(members.id, member.id));
  await db.delete(ecosystemTerms).where(inArray(ecosystemTerms.name, [NEW]));
}
console.log(failed ? `${failed} GAGAL` : "SEMUA LULUS");
process.exit(failed ? 1 : 0);
