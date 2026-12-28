import { createTenantDb } from "@jalajogja/db";
import { getTenantAccess } from "@/lib/tenant";
import { redirect, notFound } from "next/navigation";
import { eq } from "drizzle-orm";
import { canEdit, getPermission } from "@/lib/permissions";
import { canSeeLetter } from "@/lib/letter-access.server";
import { RecordLetterScreen } from "@/components/letters/record-letter-screen";

export default async function EditSuratMasukPage({ params }: { params: Promise<{ tenant: string; id: string }> }) {
  const { tenant: slug, id } = await params;
  const access = await getTenantAccess(slug);
  if (!access) redirect("/app/login");

  const tenant = createTenantDb(slug);
  const { db, schema } = tenant;
  const [letter] = await db.select().from(schema.letters).where(eq(schema.letters.id, id)).limit(1);
  if (!letter || letter.type !== "incoming" || !(await canSeeLetter(tenant, access, id))) notFound();
  if (!canEdit(access.tenantUser, "surat")
    && !(getPermission(access.tenantUser, "surat") === "own" && letter.createdBy === access.tenantUser.id)) notFound();

  return (
    <RecordLetterScreen slug={slug} direction="incoming" isArchive={letter.isArchive} letterId={id}
      initial={{
        typeId: letter.typeId ?? "", letterNumber: letter.letterNumber ?? "", subject: letter.subject,
        body: letter.body ?? "", sender: letter.sender, recipient: letter.recipient, letterDate: letter.letterDate,
        receivedDate: letter.receivedDate ?? "", agendaNumber: letter.agendaNumber ?? "", contactId: letter.contactId ?? "",
      }} />
  );
}
