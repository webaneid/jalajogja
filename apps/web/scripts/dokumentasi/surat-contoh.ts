// Surat rekaan untuk gambar tanda tangan: satu surat biasa (Ketua Umum) dan satu pernyataan kesediaan (penerima).
import { randomBytes } from "crypto";
import { eq } from "drizzle-orm";
import { createTenantDb, db, members } from "@jalajogja/db";
import { SLUG } from "./organisasi-contoh";

const token = () => randomBytes(32).toString("hex");
const nanti = () => new Date(Date.now() + 7 * 86_400_000);
const p = (...isi: string[]) => JSON.stringify({ type: "doc", content: isi.map((text) => ({ type: "paragraph", content: [{ type: "text", text }] })) });

export async function suratContoh() {
  const { db: tdb, schema } = createTenantDb(SLUG);
  const anggota = async (nama: string) => (await db.select({ id: members.id }).from(members).where(eq(members.name, nama)))[0]!.id;
  const [ketua] = await tdb.select({ id: schema.officers.id }).from(schema.officers).where(eq(schema.officers.memberId, await anggota("Abdullah Hakim")));
  const [pembuat] = await tdb.select({ id: schema.users.id }).from(schema.users).limit(1);
  const umum = { type: "outgoing" as const, sender: "Forum Contoh Nusantara", letterDate: "2027-01-01", status: "draft" as const, createdBy: pembuat!.id };

  const [undangan, kesediaan] = await tdb.insert(schema.letters).values([
    { ...umum, letterNumber: "001/FCN/I/2027", subject: "Undangan Silaturahmi Nasional", recipient: "Seluruh Anggota",
      body: p("Dengan hormat,", "Kami mengundang Bapak/Ibu menghadiri Silaturahmi Nasional pada Senin, 15 Februari 2027, pukul 08.00 WIB di Aula Contoh, Ponorogo.", "Atas kehadirannya kami ucapkan terima kasih.") },
    { ...umum, letterNumber: "002/FCN/I/2027", subject: "Pernyataan Kesediaan Menjadi Panitia", recipient: "Umar Hidayat",
      mergeFields: { "recipient.ref": `member:${await anggota("Umar Hidayat")}` },
      body: p("Saya yang bertanda tangan di bawah ini, Umar Hidayat, menyatakan kesediaan menjadi panitia Silaturahmi Nasional 2027.", "{{ttd.penerima}}") },
  ]).returning({ id: schema.letters.id });

  const tautanTtd = token(), tautanSedia = token(), hash = token();
  await tdb.insert(schema.letterSignatures).values([
    { letterId: undangan!.id, officerId: ketua!.id, signingToken: tautanTtd, signingTokenExpiresAt: nanti() },
    { letterId: kesediaan!.id, officerId: ketua!.id, signedAt: new Date(), verificationHash: hash },
  ]);
  await tdb.insert(schema.letterConsents).values({ letterId: kesediaan!.id, token: tautanSedia, tokenExpiresAt: nanti() });
  return { tautanTtd, tautanSedia, hash, kesediaan: kesediaan!.id };
}
