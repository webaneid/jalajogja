// Uji font brand: katalog, aturan pilihan, font tertanam di PDF, pembekuan dokumen bertanda tangan. Hanya DB lokal.
// WAJIB dijalankan dengan Node (di Bun, PDF berfont web macet pada render ketiga): bundel dengan Bun.build --target=node
// (stub "server-only"; external playwright, sharp), lalu `node --env-file=.env.local <hasil> <slug>`.
import { existsSync } from "node:fs";
import { eq } from "drizzle-orm";
import { createTenantDb } from "@jalajogja/db";
import { FONTS, brandFonts, documentFonts, fontFaceCss, frozenFonts } from "@/lib/fonts";
import { documentBodyCss } from "@/lib/document-style";
import { renderLetterPdf } from "@/lib/letter-pdf.server";
import { freezeSignedFonts } from "@/lib/document-fonts.server";

if (!/localhost|127\.0\.0\.1/.test(process.env.DATABASE_URL ?? "")) throw new Error("Hanya DB lokal.");
let failed = 0;
const check = (name: string, ok: boolean) => { console.log(ok ? "ok  " : "GAGAL", name); if (!ok) failed++; };

const missing = Object.values(FONTS).flatMap((f) => (f.faces ?? []).map((x) => `public/fonts/${f.file}-${x}.woff2`)).filter((p) => !existsSync(p));
check("semua berkas katalog ada", missing.length === 0);
check("bawaan Inter", brandFonts({}).heading === "Inter" && brandFonts({ font: 'x"}' }).body === "Inter");
const brand = { font: "Montserrat", heading_font: "Albert Sans" };
const doc = (letter_config: object) => documentFonts({ letter_config }, brand);
check("tanpa pilihan = brand", doc({}).body === "Montserrat" && doc({}).heading === "Albert Sans");
check("Times lama = brand", doc({ body_font: "Times New Roman" }).body === "Montserrat");
check("pilihan lama lain dipertahankan", doc({ body_font: "Lora" }).body === "Lora" && doc({ body_font: "Lora" }).heading === "Lora");
check("pilihan baru Times dihormati", doc({ doc_body_font: "Times New Roman", doc_heading_font: "" }).body === "Times New Roman");
check("pilihan kosong = brand", doc({ body_font: "Lora", doc_body_font: "", doc_heading_font: "" }).body === "Montserrat");
check("font beku tidak sah ditolak", frozenFonts({ heading: "x", body: "Inter" }) === null);
check("judul = teks dimuat sekali", fontFaceCss(["Inter", "Inter"]) === fontFaceCss(["Inter"]) && !fontFaceCss(["Inter"]).includes("Lora"));

// Font yang benar-benar tertanam di PDF
const pdfFonts = async (heading: string, body: string) => {
  const pdf = await renderLetterPdf(`<!DOCTYPE html><html><head><style>${documentBodyCss(".d", { heading, body })}</style></head>
    <body><div class="d"><h1>Judul Surat</h1><p>Isi surat biasa, <strong>tebal</strong> dan <em>miring</em>.</p></div></body></html>`, "A4");
  return [...new Set([...pdf.toString("latin1").matchAll(/\/BaseFont\s*\/(?:[A-Z]{6}\+)?([A-Za-z0-9-]+)/g)].map((m) => m[1]))].join(",");
};
for (const [name, def] of Object.entries(FONTS).filter(([, f]) => f.file)) {
  const got = await pdfFonts(name, name);
  const want = name.replace(/ /g, "").toLowerCase();
  check(`PDF ${name}: ${got}`, got.toLowerCase().split(",").every((f) => f.startsWith(want.slice(0, 5))) && !!def);
}
const mix = (await pdfFonts("Philosopher", "Inter")).toLowerCase();
check(`PDF judul + teks beda: ${mix}`, mix.includes("philosopher") && mix.includes("inter"));

// Pembekuan: notulen & surat bertanda tangan dicap, draf tidak, tanda tangan dicabut = dilepas
const slug = process.argv[2];
if (slug) {
  const { db, schema } = createTenantDb(slug);
  const base = { title: "uji-font", meetingType: "uji", meetingDate: "2027-01-01", leaderName: "a", leaderPosition: "b", notulisName: "c" };
  const [signed] = await db.insert(schema.meetingMinutes).values(base).returning();
  const [draft] = await db.insert(schema.meetingMinutes).values(base).returning();
  const [user] = await db.select({ id: schema.users.id }).from(schema.users).limit(1);
  const [letter] = await db.insert(schema.letters).values({ createdBy: user.id, type: "outgoing", subject: "uji-font", sender: "a", recipient: "b", letterDate: "2027-01-01" }).returning();
  try {
    await db.insert(schema.minutesSignatures).values({ minutesId: signed.id, role: "leader", token: crypto.randomUUID(), tokenExpiresAt: new Date(), signedAt: new Date(), verificationHash: crypto.randomUUID() });
    await db.insert(schema.letterConsents).values({ letterId: letter.id, token: crypto.randomUUID(), tokenExpiresAt: new Date(), answer: "yes", answeredAt: new Date() });
    await freezeSignedFonts(slug);
    const read = async () => ({
      signed: (await db.select().from(schema.meetingMinutes).where(eq(schema.meetingMinutes.id, signed.id)))[0].docFonts,
      draft: (await db.select().from(schema.meetingMinutes).where(eq(schema.meetingMinutes.id, draft.id)))[0].docFonts,
      letter: (await db.select().from(schema.letters).where(eq(schema.letters.id, letter.id)))[0].docFonts,
    });
    let r = await read();
    check("bertanda tangan dibekukan", !!frozenFonts(r.signed) && !!frozenFonts(r.letter));
    check("draf tidak dibekukan", r.draft === null);
    await db.delete(schema.minutesSignatures).where(eq(schema.minutesSignatures.minutesId, signed.id));
    await freezeSignedFonts(slug);
    r = await read();
    check("tanda tangan dicabut = dilepas", r.signed === null && !!r.letter);
  } finally {
    await db.delete(schema.letters).where(eq(schema.letters.id, letter.id));
    await db.delete(schema.meetingMinutes).where(eq(schema.meetingMinutes.id, signed.id));
    await db.delete(schema.meetingMinutes).where(eq(schema.meetingMinutes.id, draft.id));
  }
}
console.log(failed ? `${failed} GAGAL` : "semua lolos");
process.exit(failed ? 1 : 0);
