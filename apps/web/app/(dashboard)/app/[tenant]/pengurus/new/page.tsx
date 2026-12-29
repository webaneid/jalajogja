import { createTenantDb, db, members, tenantMemberships, contacts } from "@jalajogja/db";
import { getOfficerEligibleIds } from "@/lib/officer-eligibility.server";
import { canEdit, canManageMembership } from "@/lib/permissions";
import { getTenantAccess } from "@/lib/tenant";
import { redirect } from "next/navigation";
import { and, eq, inArray } from "drizzle-orm";
import { listTerms } from "@/lib/officer-term.server";
import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import { OfficerForm } from "@/components/pengurus/officer-form";

export default async function PengurusNewPage({
  params,
  searchParams,
}: {
  params: Promise<{ tenant: string }>;
  searchParams: Promise<{ term?: string; ganti?: string }>;
}) {
  const { tenant: slug } = await params;
  const { term: termParam, ganti } = await searchParams;
  const access = await getTenantAccess(slug);
  if (!access) redirect("/app/login");
  if (!canEdit(access.tenantUser, "pengurus")) redirect(`/app/${slug}/dashboard`);

  const tenantHandle = createTenantDb(slug);
  const { db: tenantDb, schema } = tenantHandle;
  const tenantId = access.tenant.id;

  const terms = await listTerms(tenantHandle);
  const term = terms.find((t) => t.id === termParam) ?? terms.find((t) => t.status === "active");
  if (!term || term.status === "closed") redirect(`/app/${slug}/pengurus/periode`);

  // "Ganti pengurus": jabatan diwarisi dari yang diganti
  const replaced = ganti && /^[0-9a-f-]{36}$/i.test(ganti)
    ? (await tenantDb.select().from(schema.officers).where(and(eq(schema.officers.id, ganti), eq(schema.officers.termId, term.id))).limit(1))[0]
    : undefined;
  const [replacedMember] = replaced
    ? await db.select({ name: members.name }).from(members).where(eq(members.id, replaced.memberId)).limit(1)
    : [];

  // Fetch anggota aktif + email dari contacts
  const memberships = await db
    .select({ memberId: tenantMemberships.memberId })
    .from(tenantMemberships)
    .where(eq(tenantMemberships.tenantId, tenantId));

  // Email dan peran kustom hanya dipakai bagian "akses dashboard"
  const canActivate = canManageMembership(access.tenantUser);
  const eligible = await getOfficerEligibleIds(access.tenant);
  const memberIds = memberships.map((m) => m.memberId).filter((id) => eligible.has(id));

  let allMembers: { id: string; name: string; memberNumber: string | null; email: string | null; hasAccount: boolean }[] = [];
  if (memberIds.length > 0) {
    const rows = await db
      .select({
        id:               members.id,
        name:             members.name,
        memberNumber:     members.memberNumber,
        email:            contacts.email,
        betterAuthUserId: members.betterAuthUserId,
      })
      .from(members)
      .leftJoin(contacts, eq(contacts.id, members.contactId))
      .where(inArray(members.id, memberIds))
      .orderBy(members.name);

    allMembers = rows.map(r => ({
      id:           r.id,
      name:         r.name,
      memberNumber: r.memberNumber,
      email:        canActivate ? r.email : null,
      hasAccount:   !!r.betterAuthUserId,
    }));
  }

  // Fetch divisi aktif
  const divisions = await tenantDb
    .select({ id: schema.divisions.id, name: schema.divisions.name, code: schema.divisions.code })
    .from(schema.divisions)
    .where(and(eq(schema.divisions.isActive, true), eq(schema.divisions.termId, term.id)))
    .orderBy(schema.divisions.sortOrder, schema.divisions.name);

  // Fetch custom roles
  const customRoles = !canActivate ? [] : await tenantDb
    .select({ id: schema.customRoles.id, name: schema.customRoles.name })
    .from(schema.customRoles)
    .orderBy(schema.customRoles.name);

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center gap-3">
        <Link
          href={`/app/${slug}/pengurus`}
          className="flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
        >
          <ChevronLeft className="h-4 w-4" />
          Pengurus
        </Link>
      </div>

      <div>
        <h1 className="text-xl font-semibold">{replaced ? `Ganti ${replacedMember?.name ?? "Pengurus"}` : "Tambah Pengurus"}</h1>
        <p className="text-sm text-muted-foreground">{term.name}</p>
        <p className="text-sm text-muted-foreground mt-0.5">
          Pilih anggota yang sudah punya nomor keanggotaan, isi jabatan, dan opsional aktifkan akses dashboard.
        </p>
      </div>

      <OfficerForm
        slug={slug}
        members={allMembers}
        divisions={divisions.map((d) => ({ ...d, code: d.code ?? null }))}
        customRoles={customRoles}
        canActivate={canActivate}
        termId={term.id}
        replaceOfficerId={replaced?.id}
        defaultValues={{
          position:    replaced?.position ?? "",
          divisionId:  replaced?.divisionId ?? "",
          canSign:     replaced?.canSign ?? false,
          sortOrder:   replaced?.sortOrder ?? 0,
          periodStart: replaced ? new Date().toISOString().slice(0, 10) : term.startDate,
          periodEnd:   term.endDate ?? "",
        }}
      />
    </div>
  );
}
