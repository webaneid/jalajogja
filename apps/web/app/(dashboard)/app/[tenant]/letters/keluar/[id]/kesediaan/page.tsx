import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { and, asc, eq, inArray } from "drizzle-orm";
import { createTenantDb } from "@jalajogja/db";
import { getTenantAccess } from "@/lib/tenant";
import { canEdit } from "@/lib/permissions";
import { DEFAULT_CONSENT } from "@/lib/letter-consent";
import { consentRecipient } from "@/lib/letter-consent.server";
import { toWaDigits } from "@/lib/phone";
import { ConsentAdmin, type ConsentRow } from "./client";

export default async function ConsentAdminPage({ params }: { params: Promise<{ tenant: string; id: string }> }) {
  const { tenant: slug, id } = await params;
  const access = await getTenantAccess(slug);
  if (!access) redirect("/app/login");
  if (!canEdit(access.tenantUser, "surat") || !/^[0-9a-f-]{36}$/i.test(id)) notFound();

  const tenant = createTenantDb(slug);
  const { db, schema } = tenant;
  const [parent] = await db.select().from(schema.letters)
    .where(and(eq(schema.letters.id, id), eq(schema.letters.isBulk, true))).limit(1);
  if (!parent || parent.bulkParentId) notFound();
  const [form] = await db.select().from(schema.letterConsentForms).where(eq(schema.letterConsentForms.letterId, id)).limit(1);
  const copies = await db.select().from(schema.letters).where(eq(schema.letters.bulkParentId, id)).orderBy(asc(schema.letters.recipient));
  const consents = copies.length
    ? await db.select().from(schema.letterConsents).where(inArray(schema.letterConsents.letterId, copies.map((c) => c.id)))
    : [];

  const rows: ConsentRow[] = [];
  for (const c of copies) {
    const consent = consents.find((x) => x.letterId === c.id);
    const phone = consent ? (await consentRecipient(slug, tenant, c.mergeFields, c.recipient)).phone : "";
    rows.push({
      id: c.id, name: c.recipient, number: c.letterNumber ?? "",
      answer: consent?.answer ?? null,
      path: consent ? `/${slug}/kesediaan/${consent.token}` : null,
      wa: phone ? toWaDigits(phone) : "",
      via: consent?.data?.verifiedVia ?? "",
    });
  }

  return (
    <div className="p-6 space-y-5 max-w-3xl">
      <div>
        <Link href={`/app/${slug}/letters/keluar/${id}`} className="text-sm text-muted-foreground hover:underline">← Kembali ke surat</Link>
        <h1 className="text-lg font-semibold mt-1">Form Kesediaan — {parent.subject}</h1>
      </div>
      <ConsentAdmin slug={slug} letterId={id} saved={!!form}
        initial={form ? { title: form.title, statement: form.statement, closing: form.closing } : DEFAULT_CONSENT} rows={rows} />
    </div>
  );
}
