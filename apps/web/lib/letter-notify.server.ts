import "server-only";
// Kirim notifikasi disposisi lewat kanal yang DIPILIH pengirim (WhatsApp atau email).

import { activeUser } from "@/lib/tenant-user";
import { currentOfficer } from "@/lib/officer-term.server";
import { and, eq } from "drizzle-orm";
import { isTenantMember } from "@/lib/tenant-membership.server";
import { contacts, createTenantDb, db, members } from "@jalajogja/db";
import { sendWaNotification } from "@/lib/whatsapp";
import { sendMailForTenant } from "@/lib/mail-dispatch.server";
import { resolveWaTemplateText, waAppUrl, waTextToEmailHtml } from "@/lib/wa-notify";
import { renderTemplateString } from "@/lib/wa-templates";

export async function memberContact(memberId: string) {
  const [row] = await db
    .select({ name: members.name, phone: contacts.phone, whatsapp: contacts.whatsapp, email: contacts.email })
    .from(members).leftJoin(contacts, eq(contacts.id, members.contactId))
    .where(eq(members.id, memberId)).limit(1);
  return row ? { name: row.name, phone: row.whatsapp || row.phone || null, email: row.email || null } : null;
}

/** Penerima surat: anggota sah tenant ini, atau pengurus/pengguna dashboard-nya. */
export async function canReceiveLetter(
  slug: string, tenant: { id: string; tenantType: string | null | undefined }, memberId: string,
): Promise<boolean> {
  if (await isTenantMember(memberId, tenant)) return true;
  const { db: tdb, schema } = createTenantDb(slug);
  const [officer] = await tdb.select({ id: schema.officers.id }).from(schema.officers)
    .where(and(eq(schema.officers.memberId, memberId), currentOfficer(createTenantDb(slug)))).limit(1);
  if (officer) return true;
  const [user] = await tdb.select({ id: schema.users.id }).from(schema.users).where(and(eq(schema.users.memberId, memberId), activeUser(schema))).limit(1);
  return !!user;
}

export async function sendDisposition(slug: string, d: {
  memberId: string; token: string; kind: string; instruction: string | null; dueDate: string | null;
  channel: string; subject: string; sender: string;
}): Promise<boolean> {
  if (d.channel === "none") return false;
  const to = await memberContact(d.memberId);
  if (!to) return false;
  const tenantDb = createTenantDb(slug);
  const tpl = await resolveWaTemplateText(tenantDb, "letter_disposition");
  if (!tpl) return false;
  const message = renderTemplateString(tpl, {
    name: to.name,
    kind: d.kind === "tindak_lanjut" ? "Mohon ditindaklanjuti" : "Sebagai pemberitahuan",
    letterSubject: d.subject,
    sender: d.sender || "-",
    instruction: d.instruction || "-",
    dueDate: d.dueDate || "-",
    url: await waAppUrl(slug, `/surat/${d.token}`),
  });
  try {
    if (d.channel === "whatsapp") {
      if (!to.phone) return false;
      return (await sendWaNotification({ slug, event: "letter_disposition", to: to.phone, message, skipEventToggle: true })).ok;
    }
    if (!to.email) return false;
    return (await sendMailForTenant(tenantDb, { to: to.email, subject: `Surat: ${d.subject}`, html: waTextToEmailHtml(message) })).ok;
  } catch (e) {
    console.error("[sendDisposition]", e);
    return false;
  }
}
