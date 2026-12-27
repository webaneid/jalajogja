import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { and, asc, eq, inArray, isNotNull } from "drizzle-orm";
import { createTenantDb } from "@jalajogja/db";
import { getTenantAccess } from "@/lib/tenant";
import { canEdit } from "@/lib/permissions";
import { RECIPIENT_MARK } from "@/lib/letter-consent";
import { recipientData } from "@/lib/letter-recipient.server";
import { signatureSourceId } from "@/lib/letter-content.server";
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
    .where(eq(schema.letters.id, id)).limit(1);
  if (!parent || parent.bulkParentId) notFound();
  const children = await db.select().from(schema.letters).where(eq(schema.letters.bulkParentId, id)).orderBy(asc(schema.letters.recipient));
  const copies = children.length ? children : parent.recipient.trim() ? [parent] : [];
  const consents = copies.length
    ? await db.select().from(schema.letterConsents).where(inArray(schema.letterConsents.letterId, copies.map((c) => c.id)))
    : [];

  const sourceId = copies[0] ? await signatureSourceId(db, schema, copies[0].id) : id;
  const [signature] = await db.select({ id: schema.letterSignatures.id }).from(schema.letterSignatures)
    .where(and(eq(schema.letterSignatures.letterId, sourceId), isNotNull(schema.letterSignatures.signedAt))).limit(1);
  const letterPath = `/app/${slug}/letters/keluar/${id}`;
  const steps = [
    { done: !!parent.body?.includes(RECIPIENT_MARK), text: `Taruh ${RECIPIENT_MARK} di isi surat, di tempat penerima tanda tangan`, href: `${letterPath}/edit` },
    { done: copies.length > 0, text: "Pilih penerima: isi \"Kepada\", atau Tambah Penerima untuk banyak orang", href: `${letterPath}/bulk` },
    { done: !!signature, text: "Tanda tangan pengurus (cukup sekali)", href: letterPath },
    { done: consents.length > 0, text: "Klik Buat tautan, lalu kirim ke tiap penerima", href: null },
  ];

  const rows: ConsentRow[] = [];
  for (const c of copies) {
    const consent = consents.find((x) => x.letterId === c.id);
    const phone = consent ? (await recipientData(slug, tenant, c)).phone : "";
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
        <h1 className="text-lg font-semibold mt-1">Tanda Tangan Penerima — {parent.subject}</h1>
      </div>
      <ol className="space-y-1.5 rounded-lg border border-border p-4 text-sm">
        {steps.map((s, i) => (
          <li key={s.text} className="flex gap-2">
            <span className={s.done ? "text-green-700" : "text-muted-foreground"}>{s.done ? "✓" : `${i + 1}.`}</span>
            {s.href && !s.done ? <Link className="text-primary underline" href={s.href}>{s.text}</Link> : <span>{s.text}</span>}
          </li>
        ))}
      </ol>
      <ConsentAdmin slug={slug} letterId={id} rows={rows} />
    </div>
  );
}
