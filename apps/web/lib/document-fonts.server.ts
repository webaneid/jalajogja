import "server-only";
// Dipanggil TEPAT SEBELUM pengaturan font disimpan: dokumen yang sudah ditandatangani dicap dengan font lama,
// sehingga tidak ikut berubah. Dokumen yang tanda tangannya sudah dicabut kembali mengikuti pengaturan.
import { and, inArray, isNotNull, isNull, or, sql } from "drizzle-orm";
import { createTenantDb, getSettings } from "@jalajogja/db";
import { documentFonts } from "@/lib/fonts";

export async function freezeSignedFonts(slug: string) {
  const tenant = createTenantDb(slug);
  const { db, schema } = tenant;
  const [general, display] = await Promise.all([getSettings(tenant, "general"), getSettings(tenant, "display")]);
  const fonts = documentFonts(general, display);

  const { letters, letterSignatures: sigs, letterConsents: consents, meetingMinutes: minutes, minutesSignatures: msigs } = schema;
  const signedIds = db.select({ id: sigs.letterId }).from(sigs).where(isNotNull(sigs.signedAt));
  const answeredIds = db.select({ id: consents.letterId }).from(consents).where(isNotNull(consents.answeredAt));
  // salinan surat massal memakai tanda tangan surat induk
  const letterSigned = or(inArray(letters.id, signedIds), inArray(letters.bulkParentId, signedIds), inArray(letters.id, answeredIds))!;
  const minutesSigned = inArray(minutes.id, db.select({ id: msigs.minutesId }).from(msigs).where(isNotNull(msigs.signedAt)));

  await db.update(letters).set({ docFonts: fonts }).where(and(isNull(letters.docFonts), letterSigned));
  await db.update(letters).set({ docFonts: null }).where(and(isNotNull(letters.docFonts), sql`coalesce(${letterSigned}, false) = false`));
  await db.update(minutes).set({ docFonts: fonts }).where(and(isNull(minutes.docFonts), minutesSigned));
  await db.update(minutes).set({ docFonts: null }).where(and(isNotNull(minutes.docFonts), sql`coalesce(${minutesSigned}, false) = false`));
}
