import { ShowMapLock } from "@/components/maps/location-picker";
import { getPendingForTenant } from "@/lib/member-change.server";
import { waAppUrl } from "@/lib/wa-notify";
import { PendingChangeNotice } from "@/components/members/pending-change-notice";
import Link from "next/link";
import { EditLockGate } from "@/components/members/edit-lock";
import { getEditVersion } from "@/lib/member-lock.server";
import { notFound, redirect } from "next/navigation";
import { eq, and } from "drizzle-orm";
import { ChevronLeft } from "lucide-react";
import {
  db,
  members,
  tenantMemberships,
  tenants,
  contacts,
  createTenantDb,
} from "@jalajogja/db";
import { getTenantAccess } from "@/lib/tenant";
import { canEdit, canManageMembership } from "@/lib/permissions";
import { getEnabledEkosistemModules, getEkosistemModuleLabels } from "@/lib/ekosistem-modules.server";
import { getTaxonomyOverrides } from "@/lib/taxonomy-overrides.server";
import { MemberEditShell } from "@/components/members/member-edit-shell";
import { getProfessionalRows } from "@/lib/member-data/queries.server";
import { loadBusinesses, loadPesantren, loadMemberData, loadEducations } from "@/lib/member-data/loaders.server";
import type { ApiRow as BusinessRow } from "@/app/(public)/[tenant]/akun/usaha/usaha-client";
import { ActivationSection } from "@/components/members/activation-section";
import { UnlinkSection } from "@/components/members/unlink-section";

export default async function EditMemberPage({
  params,
  searchParams,
}: {
  params: Promise<{ tenant: string; id: string }>;
  searchParams: Promise<{ tab?: string }>;
}) {
  const { tenant: slug, id: memberId } = await params;

  const access = await getTenantAccess(slug);
  if (!access) redirect("/dashboard-redirect");
  if (!canEdit(access.tenantUser, "anggota")) redirect(`/app/${slug}/dashboard`);

  // Ambil semua data anggota secara paralel
  // Dibaca sebelum datanya: dipakai mendeteksi layar basi saat mulai edit
  const lockVersion = await getEditVersion(memberId);

  const [memberRow, tenantRow, enabledModules, taxonomyOverrides, moduleLabels, businesses, pesantrenRows, professionalRows] = await Promise.all([
    // Keanggotaan tenant — sekaligus bukti anggota ini milik tenant
    db
      .select({
        name: members.name,
        betterAuthUserId: members.betterAuthUserId,
        phone: contacts.phone,
        whatsapp: contacts.whatsapp,
        status: tenantMemberships.status,
        joinedAt: tenantMemberships.joinedAt,
      })
      .from(members)
      .innerJoin(
        tenantMemberships,
        and(eq(tenantMemberships.memberId, members.id), eq(tenantMemberships.tenantId, access.tenant.id)),
      )
      .leftJoin(contacts, eq(contacts.id, members.contactId))
      .where(eq(members.id, memberId))
      .limit(1)
      .then((r) => r[0]),
    db.select({ name: tenants.name }).from(tenants).where(eq(tenants.id, access.tenant.id)).limit(1).then((r) => r[0]),
    getEnabledEkosistemModules(createTenantDb(slug)),
    getTaxonomyOverrides(createTenantDb(slug)),
    getEkosistemModuleLabels(createTenantDb(slug)),
    loadBusinesses(memberId),
    loadPesantren(memberId),
    getProfessionalRows(memberId),
  ]);

  if (!memberRow) notFound();

  const changeRequest = await getPendingForTenant(access.tenant.id, memberId);
  const approvalUrl = changeRequest ? await waAppUrl(slug, "/akun/persetujuan") : "";

  // Pemuat yang sama dengan GET /api/akun/* — dipanggil setelah keanggotaan terbukti
  const [memberData, educations] = await Promise.all([loadMemberData(memberId, slug), loadEducations(memberId)]);

  return (
    <div className="p-6 max-w-3xl mx-auto">
      <Link
        href={`/app/${slug}/members/${memberId}`}
        className="mb-4 flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
      >
        <ChevronLeft className="h-4 w-4" /> Kembali ke Detail
      </Link>

      <h1 className="mb-1 text-2xl font-bold">Edit Anggota</h1>
      <p className="mb-6 text-sm text-muted-foreground">{memberRow.name}</p>

      {changeRequest && (
        <PendingChangeNotice slug={slug} memberId={memberId} request={changeRequest} url={approvalUrl}
          phone={memberRow.whatsapp || memberRow.phone} canCancel />
      )}

      <EditLockGate slug={slug} memberId={memberId} baseVersion={lockVersion}>
      <ShowMapLock locked={!!memberRow.betterAuthUserId}>
      <MemberEditShell
        memberId={memberId}
        slug={slug}
        data={memberData}
        educations={educations}
        status={memberRow.status}
        joinedAt={memberRow.joinedAt}
        businessRows={businesses as unknown as BusinessRow[] /* bentuk sama dengan GET /api/akun */}
        pesantrenRows={pesantrenRows}
        professionalRows={professionalRows}
        initialTab={(await searchParams).tab}
        enabledModules={enabledModules}
        taxonomyOverrides={taxonomyOverrides}
        moduleLabels={moduleLabels}
      />
      </ShowMapLock>
      </EditLockGate>

      <div className="mt-8">
        <ActivationSection
          slug={slug}
          memberId={memberId}
          hasAccount={!!memberRow.betterAuthUserId}
        />
        {memberRow.betterAuthUserId && canManageMembership(access.tenantUser) && (
          <UnlinkSection slug={slug} tenantId={access.tenant.id} memberId={memberId} actorUserId={access.userId} />
        )}
      </div>
    </div>
  );
}
