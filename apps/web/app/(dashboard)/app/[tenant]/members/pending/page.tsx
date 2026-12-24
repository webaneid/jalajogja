import Link from "next/link";
import { redirect } from "next/navigation";
import { and, desc, eq, inArray } from "drizzle-orm";
import { db, members, contacts, tenantMemberships } from "@jalajogja/db";
import { getTenantAccess } from "@/lib/tenant";
import { hasFullAccess, hasReadAccess } from "@/lib/permissions";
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
  const canManage = hasFullAccess(access.tenantUser, "anggota");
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
    <div className="p-6">
      <h1 className="text-2xl font-bold">Anggota Pending</h1>
      <p className="mt-0.5 mb-6 text-sm text-muted-foreground">
        Mendaftar sendiri lewat {access.tenant.name} dan belum resmi menjadi anggota
        {isForum ? " (menunggu persetujuan atau ditolak)." : " (data belum lengkap)."} {rows.length} orang.
      </p>

      <div className="rounded-xl border border-border bg-card overflow-x-auto">
        {rows.length === 0 ? (
          <div className="py-16 text-center text-sm text-muted-foreground">Tidak ada pendaftar yang menunggu.</div>
        ) : (
          <table className="w-full text-sm">
            <thead className="border-b border-border bg-muted/40">
              <tr className="text-left text-muted-foreground">
                <th className="px-4 py-3 font-medium">Nama</th>
                <th className="px-4 py-3 font-medium">Kontak</th>
                <th className="px-4 py-3 font-medium">Daftar</th>
                <th className="px-4 py-3 font-medium">{isForum ? "Status" : "Yang belum diisi"}</th>
                {isForum && canManage && <th className="px-4 py-3 font-medium">Aksi</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {rows.map((m) => {
                const badge = isForum ? resolveForumStatusBadge(m.forumStatus as ForumStatus | null, !!m.hasAccount) : null;
                return (
                  <tr key={m.id} className="hover:bg-muted/30 align-top">
                    <td className="px-4 py-3">
                      <Link href={`/app/${slug}/members/${m.id}`} className="font-medium hover:text-primary hover:underline">{m.name}</Link>
                    </td>
                    <td className="px-4 py-3 text-muted-foreground">
                      <div>{displayPhone(m.phone) || "—"}</div>
                      <div className="text-xs">{m.email}</div>
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap text-muted-foreground">
                      {m.registeredAt?.toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Jakarta" }) ?? "—"}
                    </td>
                    <td className="px-4 py-3">
                      {badge ? (
                        <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${badge.colorClass}`}>{badge.label}</span>
                      ) : (
                        <span className="text-xs text-muted-foreground">{missingById.get(m.id)?.join(", ")}</span>
                      )}
                    </td>
                    {isForum && canManage && (
                      <td className="px-4 py-3">
                        <ForumStatusActions slug={slug} memberId={m.id} forumStatus={m.forumStatus as ForumStatus | null} />
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
