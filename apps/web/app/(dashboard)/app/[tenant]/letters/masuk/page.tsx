import { createTenantDb } from "@jalajogja/db";
import { getTenantAccess } from "@/lib/tenant";
import { redirect } from "next/navigation";
import { and, eq, desc } from "drizzle-orm";
import { visibleLetters } from "@/lib/letter-access.server";
import { ListPage } from "@/components/dashboard/list-page";
import { LetterListClient } from "@/components/letters/letter-list-client";

export default async function SuratMasukPage({
  params,
}: {
  params: Promise<{ tenant: string }>;
}) {
  const { tenant: slug } = await params;
  const access = await getTenantAccess(slug);
  if (!access) redirect("/app/login");

  const { db: tenantDb, schema } = createTenantDb(slug);

  const letters = await tenantDb
    .select({
      id:           schema.letters.id,
      letterNumber: schema.letters.letterNumber,
      subject:      schema.letters.subject,
      sender:       schema.letters.sender,
      recipient:    schema.letters.recipient,
      letterDate:   schema.letters.letterDate,
      status:       schema.letters.status,
      inter:        schema.letters.interTenantStatus,
      isBulk:       schema.letters.isBulk,
      pdfUrl:       schema.letters.pdfUrl,
      createdAt:    schema.letters.createdAt,
      typeName:     schema.letterTypes.name,
      agendaNumber: schema.letters.agendaNumber,
      isArchive:    schema.letters.isArchive,
    })
    .from(schema.letters)
    .leftJoin(schema.letterTypes, eq(schema.letterTypes.id, schema.letters.typeId))
    .where(and(eq(schema.letters.type, "incoming"), visibleLetters({ db: tenantDb, schema }, access)))
    .orderBy(desc(schema.letters.createdAt));

  return (
    <ListPage title="Surat Masuk" description={`${letters.length} surat`}>
      <LetterListClient
        slug={slug}
        type="incoming"
        initialLetters={letters.map((l) => ({
          ...l,
          status:       l.inter === "pending" ? "pending" : l.status,
          letterNumber: l.letterNumber ?? null,
          isBulk:       false,
          pdfUrl:       null,
        }))}
      />
    </ListPage>
  );
}
