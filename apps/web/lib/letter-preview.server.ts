import "server-only";
// Teks surat untuk dibaca di web (halaman tanda tangan punya versinya sendiri dengan sidik isi).

import { recipientData } from "@/lib/letter-recipient.server";
import { OFFICER_MARK, RECIPIENT_MARK, replaceMark } from "@/lib/letter-consent";
import { getSettings, createTenantDb } from "@jalajogja/db";
import { buildMergeContext, resolveMergeFields } from "@/lib/letter-merge";
import { renderBody } from "@/lib/letter-render";
import { assignedSigners, recipientDataFromMergeFields, signatureSourceId } from "@/lib/letter-content.server";

export async function letterBodyHtml(slug: string, orgFallback: string, l: {
  id?: string;
  body: string | null; letterNumber: string | null; letterDate: string; subject: string;
  sender: string; recipient: string; mergeFields: unknown;
}, withNik = false): Promise<string> {
  const tenant = createTenantDb(slug);
  const [general, contact] = await Promise.all([getSettings(tenant, "general"), getSettings(tenant, "contact")]);
  const ctx = buildMergeContext({
    orgName: (general["site_name"] as string | undefined) ?? orgFallback,
    orgAddress: (contact.contact_address as { detail?: string } | undefined)?.detail ?? "",
    orgPhone: (contact.contact_phone as string | undefined) ?? "",
    orgEmail: (contact.contact_email as string | undefined) ?? "",
    letterNumber: l.letterNumber ?? "", letterDate: l.letterDate, subject: l.subject, sender: l.sender,
    recipient: l.recipient,
    signers: l.id ? await assignedSigners(tenant, await signatureSourceId(tenant.db, tenant.schema, l.id)) : [],
    // NIK hanya ikut bila diminta (halaman penandatanganan penerima, sesudah kode verifikasi)
    recipientData: l.id
      ? await recipientData(slug, tenant, { id: l.id, recipient: l.recipient, mergeFields: l.mergeFields }).then((d) => (withNik ? d : { ...d, nik: "" }))
      : { name: l.recipient, ...recipientDataFromMergeFields(l.mergeFields), nik: "" },
  });
  const html = renderBody(resolveMergeFields(l.body ?? "", ctx));
  return replaceMark(replaceMark(html, RECIPIENT_MARK, ""), OFFICER_MARK, "");
}
