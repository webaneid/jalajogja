import { createTenantDb, db, members } from "@jalajogja/db";
import { getTenantAccess } from "@/lib/tenant";
import { redirect, notFound } from "next/navigation";
import { and, eq } from "drizzle-orm";
import { getTerm } from "@/lib/officer-term.server";
import { AccessRolePanel } from "@/components/pengurus/access-role-panel";
import { canManageMembership, hasReadAccess } from "@/lib/permissions";
import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import { OfficerForm } from "@/components/pengurus/officer-form";

export default async function PengurusEditPage({
  params,
}: {
  params: Promise<{ tenant: string; id: string }>;
}) {
  const { tenant: slug, id: officerId } = await params;
  const access = await getTenantAccess(slug);
  if (!access) redirect("/app/login");
  if (!hasReadAccess(access.tenantUser, "pengurus")) redirect(`/app/${slug}/dashboard`);
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(officerId)) notFound();

  const tenantHandle = createTenantDb(slug);
  const { db: tenantDb, schema } = tenantHandle;

  // Fetch officer
  const [officer] = await tenantDb
    .select()
    .from(schema.officers)
    .where(eq(schema.officers.id, officerId))
    .limit(1);

  if (!officer) notFound();

  // Hanya nama anggota ini — formulir edit tidak butuh daftar anggota atau kontak
  const [memberData] = await db
    .select({ name: members.name })
    .from(members)
    .where(eq(members.id, officer.memberId))
    .limit(1);

  const term = officer.termId ? await getTerm(tenantHandle, officer.termId) : null;
  const closed = term?.status === "closed";
  const canManage = canManageMembership(access.tenantUser) && officer.memberId !== access.tenantUser.memberId;
  const customRoles = canManage && !closed
    ? await tenantDb.select({ id: schema.customRoles.id, name: schema.customRoles.name }).from(schema.customRoles).orderBy(schema.customRoles.name)
    : [];

  // Fetch divisi aktif
  const divisions = await tenantDb
    .select({ id: schema.divisions.id, name: schema.divisions.name, code: schema.divisions.code })
    .from(schema.divisions)
    .where(and(eq(schema.divisions.isActive, true), eq(schema.divisions.termId, officer.termId!)))
    .orderBy(schema.divisions.sortOrder, schema.divisions.name);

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
        <h1 className="text-xl font-semibold">Edit Pengurus</h1>
        <p className="text-sm text-muted-foreground mt-0.5">{memberData?.name ?? "—"}{term ? ` · ${term.name}` : ""}</p>
        {closed && <p className="mt-1 text-sm text-amber-700">Periode ini sudah selesai — hanya bisa dilihat.</p>}
      </div>

      {canManage && !closed && (
        <AccessRolePanel
          slug={slug}
          officerId={officerId}
          role={officer.accessRole ?? "none"}
          customRoleId={officer.customRoleId ?? ""}
          customRoles={customRoles}
          draft={term?.status === "draft"}
          replaceHref={officer.isActive ? `/app/${slug}/pengurus/new?term=${officer.termId}&ganti=${officerId}` : null}
        />
      )}

      <OfficerForm
        readOnly={closed && !canManageMembership(access.tenantUser)}
        termId={officer.termId ?? ""}
        slug={slug}
        officerId={officerId}
        members={[]}
        divisions={divisions.map((d) => ({ ...d, code: d.code ?? null }))}
        defaultValues={{
          memberId:    officer.memberId,
          memberName:  memberData?.name ?? "",
          divisionId:  officer.divisionId ?? "",
          position:    officer.position,
          periodStart: officer.periodStart,
          periodEnd:   officer.periodEnd ?? "",
          isActive:    officer.isActive,
          canSign:     officer.canSign,
          sortOrder:   officer.sortOrder,
        }}
      />
    </div>
  );
}
