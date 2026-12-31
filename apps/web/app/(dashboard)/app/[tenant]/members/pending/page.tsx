import { ListPage } from "@/components/dashboard/list-page";
import { ResponsiveTable } from "@/components/ui/responsive-table";
import Link from "next/link";
import { redirect } from "next/navigation";
import { and, desc, eq, inArray } from "drizzle-orm";
import { db, members, contacts, tenantMemberships } from "@jalajogja/db";
import { getTenantAccess } from "@/lib/tenant";
import { canEdit, hasReadAccess } from "@/lib/permissions";
import { getPendingMembers } from "@/lib/member-pending.server";
import { displayPhone } from "@/lib/phone";
import { resolveForumStatusBadge, type ForumStatus } from "@/lib/forum-status-badge";
import { ForumStatusActions } from "@/components/members/forum-status-actions";

export default async function AnggotaPendingPage({ params }: { params: Promise<{ tenant: string }> }) {
  const { tenant: slug } = await params;
  const access = await getTenantAccess(slug);
  if (!access) redirect("/dashboard-redirect");
  if (!hasReadAccess(access.tenantUser, "anggota")) redirect(`/app/${slug}/dashboard`);

  const isForum = access.tenant.tenantType === "forum";
  const canManage = canEdit(access.tenantUser, "anggota");
  const pending = await getPendingMembers(access.tenant.id, access.tenant.tenantType, slug);
  const missingById = new Map(pending.map((p) => [p.id, p.missing]));

  const rows = pending.length === 0 ? [] : await db
    .select({
      id: members.id,
      name: members.name,
      phone: contacts.phone,
      email: contacts.email,
      forumStatus: tenantMemberships.forumStatus,
      hasAccount: members.betterAuthUserId,
      registeredAt: tenantMemberships.createdAt,
    })
    .from(members)
    .innerJoin(tenantMemberships, and(eq(tenantMemberships.memberId, members.id), eq(tenantMemberships.tenantId, access.tenant.id)))
    .leftJoin(contacts, eq(contacts.id, members.contactId))
    .where(inArray(members.id, pending.map((p) => p.id)))
    .orderBy(desc(tenantMemberships.createdAt));

  return (
    <ListPage title="Anggota Pending" description={<>Mendaftar sendiri lewat {access.tenant.name} dan belum resmi menjadi anggota{isForum ? " (menunggu persetujuan atau ditolak)." : " (data belum lengkap)."} {rows.length} orang.</>}>
      <ResponsiveTable
        rows={rows} rowKey={(m) => m.id} href={(m) => `/app/${slug}/members/${m.id}`} empty="Tidak ada pendaftar yang menunggu."
        columns={[
          { key: "name", header: "Nama", card: "title", className: "min-w-44", cell: (m) => <span className="font-medium">{m.name}</span> },
          { key: "contact", header: "Kontak", cell: (m) => <span className="text-muted-foreground"><span className="block">{displayPhone(m.phone) || "—"}</span><span className="block break-all text-xs">{m.email}</span></span> },
          { key: "date", header: "Daftar", cell: (m) => <span className="whitespace-nowrap text-muted-foreground">{m.registeredAt?.toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Jakarta" }) ?? "—"}</span> },
          { key: "status", header: isForum ? "Status" : "Yang belum diisi", cell: (m) => {
            const badge = isForum ? resolveForumStatusBadge(m.forumStatus as ForumStatus | null, !!m.hasAccount) : null;
            return badge
              ? <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${badge.colorClass}`}>{badge.label}</span>
              : <span className="text-xs text-muted-foreground">{missingById.get(m.id)?.join(", ")}</span>;
          } },
          ...(isForum && canManage ? [{ key: "actions", header: "Aksi", card: "actions" as const, cell: (m: (typeof rows)[number]) => <ForumStatusActions slug={slug} memberId={m.id} forumStatus={m.forumStatus as ForumStatus | null} /> }] : []),
        ]}
      />
    </ListPage>
  );
}
