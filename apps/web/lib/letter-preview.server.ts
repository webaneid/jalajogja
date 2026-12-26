import "server-only";
// Teks surat untuk dibaca di web (halaman tanda tangan punya versinya sendiri dengan sidik isi).

import { getSettings, createTenantDb } from "@jalajogja/db";
import { buildMergeContext, resolveMergeFields } from "@/lib/letter-merge";
import { renderBody } from "@/lib/letter-render";
import { recipientDataFromMergeFields } from "@/lib/letter-content.server";

export async function letterBodyHtml(slug: string, orgFallback: string, l: {
  body: string | null; letterNumber: string | null; letterDate: string; subject: string;
  sender: string; recipient: string; mergeFields: unknown;
}): Promise<string> {
  const tenant = createTenantDb(slug);
  const [general, contact] = await Promise.all([getSettings(tenant, "general"), getSettings(tenant, "contact")]);
  const ctx = buildMergeContext({
    orgName: (general["site_name"] as string | undefined) ?? orgFallback,
    orgAddress: (contact.contact_address as { detail?: string } | undefined)?.detail ?? "",
    orgPhone: (contact.contact_phone as string | undefined) ?? "",
    orgEmail: (contact.contact_email as string | undefined) ?? "",
    letterNumber: l.letterNumber ?? "", letterDate: l.letterDate, subject: l.subject, sender: l.sender,
    recipient: l.recipient, signers: [],
    recipientData: { name: l.recipient, ...recipientDataFromMergeFields(l.mergeFields), nik: "" },
  });
  return renderBody(resolveMergeFields(l.body ?? "", ctx));
}
