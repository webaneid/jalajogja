import Link from "next/link";
import { redirect } from "next/navigation";
import { asc, eq } from "drizzle-orm";
import { createTenantDb, db, members, tenantMemberships } from "@jalajogja/db";
import { getTenantAccess } from "@/lib/tenant";
import { canManageMembership } from "@/lib/permissions";
import { listTerms } from "@/lib/officer-term.server";
import { TermPicker } from "@/components/pengurus/term-picker";
import { StaffPanel } from "@/components/pengurus/staff-panel";

export default async function StafPage({ params, searchParams }: {
  params: Promise<{ tenant: string }>; searchParams: Promise<{ term?: string }>;
}) {
  const { tenant: slug } = await params;
  const { term: termParam } = await searchParams;
  const access = await getTenantAccess(slug);
  if (!access) redirect("/app/login");
  if (!canManageMembership(access.tenantUser)) redirect(`/app/${slug}/pengurus`);

  const tenantDb = createTenantDb(slug);
  const { db: tdb, schema } = tenantDb;
  const terms = await listTerms(tenantDb);
  const term = terms.find((t) => t.id === termParam) ?? terms.find((t) => t.status === "active") ?? terms[0];
  if (!term) redirect(`/app/${slug}/pengurus/periode`);

  const [rows, customRoles, memberRows] = await Promise.all([
    tdb.select().from(schema.officerStaff).where(eq(schema.officerStaff.termId, term.id)).orderBy(asc(schema.officerStaff.name)),
    tdb.select({ id: schema.customRoles.id, name: schema.customRoles.name }).from(schema.customRoles).orderBy(schema.customRoles.name),
    // Hanya id dan nama yang dikirim ke browser
    db.select({ id: members.id, name: members.name, number: members.memberNumber }).from(tenantMemberships)
      .innerJoin(members, eq(members.id, tenantMemberships.memberId))
      .where(eq(tenantMemberships.tenantId, access.tenant.id)).orderBy(asc(members.name)),
  ]);

  return (
    <div className="max-w-3xl space-y-5 p-6">
      <div>
        <h1 className="text-xl font-semibold">Staf</h1>
        <p className="mt-0.5 text-sm text-muted-foreground">
          Admin atau pegawai di luar susunan pengurus. Pengurus ditambahkan lewat{" "}
          <Link href={`/app/${slug}/pengurus`} className="text-primary hover:underline">Daftar Pengurus</Link>.
        </p>
      </div>
      <TermPicker slug={slug} path="pengurus/staf" terms={terms} value={term.id} />
      <StaffPanel
        key={term.id}
        slug={slug}
        termId={term.id}
        status={term.status}
        customRoles={customRoles}
        members={memberRows.map((m) => ({ value: m.id, label: m.number ? `${m.name} (${m.number})` : m.name }))}
        staff={rows.map((r) => ({
          id: r.id, name: r.name, email: r.email, position: r.position, isActive: r.isActive,
          accessRole: r.accessRole, accepted: !!r.authUserId,
        }))}
      />
    </div>
  );
}
