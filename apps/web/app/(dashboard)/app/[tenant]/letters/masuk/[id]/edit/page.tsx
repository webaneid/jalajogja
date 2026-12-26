import { createTenantDb } from "@jalajogja/db";
import { getTenantAccess } from "@/lib/tenant";
import { redirect, notFound } from "next/navigation";
import { asc, eq } from "drizzle-orm";
import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import { canEdit, getPermission } from "@/lib/permissions";
import { canSeeLetter } from "@/lib/letter-access.server";
import { IncomingLetterForm } from "@/components/letters/incoming-letter-form";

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

  const letterTypes = await db
    .select({ id: schema.letterTypes.id, name: schema.letterTypes.name, code: schema.letterTypes.code })
    .from(schema.letterTypes).orderBy(asc(schema.letterTypes.sortOrder), asc(schema.letterTypes.name));

  return (
    <div className="p-6 space-y-6">
      <Link href={`/app/${slug}/letters/masuk/${id}`} className="flex w-fit items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ChevronLeft className="h-4 w-4" /> Kembali
      </Link>
      <h1 className="text-xl font-semibold">Edit Surat Masuk</h1>
      <IncomingLetterForm
        slug={slug}
        letterId={id}
        letterTypes={letterTypes}
        initial={{
          typeId: letter.typeId ?? "", letterNumber: letter.letterNumber ?? "", subject: letter.subject,
          body: letter.body ?? "", sender: letter.sender, recipient: letter.recipient, letterDate: letter.letterDate,
          receivedDate: letter.receivedDate ?? "", agendaNumber: letter.agendaNumber ?? "",
        }}
      />
    </div>
  );
}
