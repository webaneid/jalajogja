// Regresi modul Surat (docs/audit-surat-2026-12.md). HANYA DB lokal.
// bun run --preload ./scripts/stub-server-only.ts scripts/smoke-letter-lock.ts <slug-tenant>
import { eq } from "drizzle-orm";
import { createTenantDb } from "@jalajogja/db";
import { withUnsignedLetter, letterContentHash, recipientDataFromMergeFields } from "@/lib/letter-content.server";
import { safeFont, safeImageUrl, safeMargin } from "@/lib/letter-safety";
import { buildLetterHtml } from "@/lib/letter-html";
import { isAllowedPdfResource, renderLetterPdf } from "@/lib/letter-pdf.server";
import { LEGACY_LETTER_PDF } from "@/lib/minio";
import { buildMergeContext, resolveMergeFields } from "@/lib/letter-merge";

if (!/localhost|127\.0\.0\.1/.test(process.env.DATABASE_URL ?? "")) throw new Error("Hanya untuk DB lokal.");
const slug = process.argv[2] ?? "forcreator";
let failed = 0;
const check = (name: string, ok: boolean) => { if (!ok) failed++; console.log(ok ? "ok  " : "GAGAL", name); };

// Sanitasi pengaturan
check("font berisi kutip ditolak", safeFont('x";}</style><script>') === "Times New Roman");
check("url gambar javascript: ditolak", safeImageUrl("javascript:alert(1)") === null);
check("kutip pada url ter-encode", !safeImageUrl('http://a/x" onerror="y')!.includes('"'));
check("margin liar dibatasi", safeMargin("999", 20) === 80 && safeMargin("abc", 20) === 20);
check("chromium: alamat internal lain ditolak", !isAllowedPdfResource("http://127.0.0.1:5432/") && !isAllowedPdfResource("http://169.254.169.254/"));
check("pola berkas lama tidak menyentuh media", LEGACY_LETTER_PDF.test("letters/2026/12/surat_Uji_1766800000000.pdf") && !LEGACY_LETTER_PDF.test("letters/2026/12/ttd-ketua.png"));
check("kunci penerima surat massal terbaca", recipientDataFromMergeFields({ "recipient.number": "7", "recipient.nik": "3400000000000001" }).nik === "3400000000000001");

// HTML dengan pengaturan disisipi: tidak ada skrip yang tersisa
const html = await buildLetterHtml({
  letterNumber: "1", letterDate: "2026-12-27", subject: "s", sender: "a", recipient: "b", body: "", signers: [],
  orgName: "o", orgAddress: "", orgPhone: "", orgEmail: "", identitasLayout: "layout1", dateFormat: "masehi",
  attachmentLabel: null, showLampiran: true, letterTypeName: "", orgCity: "", hijriOffset: 0, signatureLayout: "double",
  primaryColor: "red;}<script>", template: { bodyFont: 'x"}</style><script>1</script>', marginTop: 20, marginRight: 20,
    marginBottom: 20, marginLeft: 25, headerImageUrl: 'x" onerror="1', footerImageUrl: null, paperSize: "A4" },
});
check("html tanpa sisipan", !html.includes("<script") && !html.includes("onerror"));
check("pdf terbentuk", (await renderLetterPdf(html, "A4")).subarray(0, 4).toString() === "%PDF");

// Isian berisi kutip/baris baru tidak merusak dokumen
const ctx = buildMergeContext({ orgName: 'A "B"\nC', orgAddress: "", orgPhone: "", orgEmail: "", letterNumber: "", letterDate: "", subject: "", sender: "", recipient: "", signers: [] });
const merged = resolveMergeFields(JSON.stringify({ type: "doc", content: [{ type: "text", text: "{{org.name}}" }] }), ctx);
check("isian dengan kutip tetap JSON sah", JSON.parse(merged).content[0].text === 'A "B"\nC');
const city = await buildLetterHtml({
  letterNumber: "1", letterDate: "2026-12-27", subject: "s", sender: "a", recipient: "b", body: "", signers: [],
  orgName: "o", orgAddress: "", orgPhone: "", orgEmail: "", identitasLayout: "layout1", dateFormat: "masehi",
  attachmentLabel: null, showLampiran: true, letterTypeName: "", orgCity: "<style>x</style>", hijriOffset: 0, signatureLayout: "double",
  template: { bodyFont: "Lora", marginTop: 20, marginRight: 20, marginBottom: 20, marginLeft: 25, headerImageUrl: null, footerImageUrl: null, paperSize: "A4" },
});
check("kota surat di-escape", !city.includes("<style>x"));

// Kunci surat bertanda tangan
const tenant = createTenantDb(slug);
const { db, schema } = tenant;
const [user] = await db.select({ id: schema.users.id, memberId: schema.users.memberId }).from(schema.users).limit(1);
if (!user?.memberId) throw new Error("Tenant uji butuh 1 pengguna yang tertaut anggota.");
const [officer] = await db.insert(schema.officers).values({ memberId: user.memberId, position: "Uji Smoke", periodStart: "2026-01-01" }).returning();
const [letter] = await db.insert(schema.letters).values({ type: "outgoing", subject: "smoke", sender: "a", recipient: "b", letterDate: "2026-12-27", createdBy: user.id }).returning();
const change = () => withUnsignedLetter(tenant, letter.id, async (tx) => { await tx.update(schema.letters).set({ subject: "diubah" }).where(eq(schema.letters.id, letter.id)); });
try {
  const [sig] = await db.insert(schema.letterSignatures).values({ letterId: letter.id, officerId: officer.id }).returning();
  check("belum TTD: boleh diubah", !(await change()).locked);
  await db.update(schema.letterSignatures).set({ signedAt: new Date() }).where(eq(schema.letterSignatures.id, sig.id));
  check("sudah TTD: ditolak", (await change()).locked);
  const [copy] = await db.insert(schema.letters).values({ type: "outgoing", subject: "salinan", sender: "a", recipient: "b", letterDate: "2026-12-27", createdBy: user.id, bulkParentId: letter.id }).returning();
  await db.update(schema.letterSignatures).set({ letterId: copy.id }).where(eq(schema.letterSignatures.id, sig.id));
  check("induk dengan salinan ber-TTD: hapus ditolak", (await withUnsignedLetter(tenant, letter.id, async () => {}, true)).locked);
  check("sidik berubah bila jenis surat berubah", letterContentHash(letter) !== letterContentHash({ ...letter, signatureLayout: "triple-row" }));
  check("sidik berubah bila isi berubah", letterContentHash(letter) !== letterContentHash({ ...letter, body: "x" }));
} finally {
  await db.delete(schema.letters).where(eq(schema.letters.id, letter.id));
  await db.delete(schema.officers).where(eq(schema.officers.id, officer.id));
}
console.log(failed ? `${failed} GAGAL` : "SEMUA LULUS");
process.exit(failed ? 1 : 0);
