import "server-only";
import { and, between, eq, inArray, or, isNotNull } from "drizzle-orm";
import type { createTenantDb } from "@jalajogja/db";
import { computeRecap, type RecapRow } from "@/lib/letter-recap";

/** Surat masuk & keluar periode itu (nota dinas tidak dihitung). Pemanggil WAJIB sudah memeriksa izin. */
export async function loadLetterRecap({ db: tdb, schema }: ReturnType<typeof createTenantDb>, start: string, end: string) {
  const { letters, letterTypes, letterContacts } = schema;
  const rows = await tdb.select({
    id: letters.id, parentId: letters.bulkParentId, type: letters.type, status: letters.status,
    letterDate: letters.letterDate, number: letters.letterNumber, subject: letters.subject,
    sender: letters.sender, recipient: letters.recipient, contactName: letterContacts.name,
    typeName: letterTypes.name, files: letters.attachmentUrls, isArchive: letters.isArchive,
  }).from(letters)
    .leftJoin(letterTypes, eq(letterTypes.id, letters.typeId))
    .leftJoin(letterContacts, eq(letterContacts.id, letters.contactId))
    // Salinan ikut diambil walau tanggalnya beda: tanggal yang menentukan adalah tanggal induk
    .where(and(inArray(letters.type, ["incoming", "outgoing"]), or(between(letters.letterDate, start, end), isNotNull(letters.bulkParentId))));
  return computeRecap(rows.map(({ files, ...r }) => ({
    ...r, hasFile: Array.isArray(files) && files.length > 0,
  })) as RecapRow[], start, end);
}
