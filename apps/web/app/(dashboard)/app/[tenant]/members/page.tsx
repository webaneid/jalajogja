import { ListPage } from "@/components/dashboard/list-page";
import { ResponsiveTable } from "@/components/ui/responsive-table";
import { Can } from "@/components/dashboard/permission-context";
import Link from "next/link";
import { eq, and, ilike, or, isNull, isNotNull, inArray, notInArray, sql } from "drizzle-orm";
import { UserPlus, Search, Upload, Download } from "lucide-react";
import { db, members, tenantMemberships } from "@jalajogja/db";
import { getTenantAccess } from "@/lib/tenant";
import { redirect } from "next/navigation";
import { canManageMembership, hasReadAccess } from "@/lib/permissions";
import { membersHref, parsePage } from "@/lib/members-list-url";
import { getIncompleteMemberIds } from "@/lib/member-incomplete.server";
import { getPendingMembers } from "@/lib/member-pending.server";
import { resolveForumStatusBadge, shouldShowAccountBadge, type ForumStatus } from "@/lib/forum-status-badge";
import { ForumStatusActions } from "@/components/members/forum-status-actions";
import { PusatFilters } from "@/components/members/pusat-filters";
import { cabangFilter, listCabangOptions, listOrgOptions, resolveOrg } from "@/lib/pusat-org.server";

const STATUS_LABEL: Record<string, string> = {
  active: "Aktif",
  inactive: "Tidak Aktif",
  alumni: "Alumni",
};

const STATUS_COLOR: Record<string, string> = {
  active: "bg-green-100 text-green-700",
  inactive: "bg-zinc-100 text-zinc-600",
  alumni: "bg-blue-100 text-blue-700",
};

const FORUM_STATUS_FILTERS: { value: string; label: string }[] = [
  { value: "", label: "Semua" },
  { value: "pending", label: "Menunggu Persetujuan" },
  { value: "active", label: "Aktif" },
  { value: "pending_claim", label: "Pending Claim" },
  { value: "suspended", label: "Ditangguhkan" },
  { value: "rejected", label: "Ditolak" },
];

const GENDER_LABEL: Record<string, string> = {
  male: "L",
  female: "P",
};

const PAGE_SIZE = 20;

export default async function MembersPage({
  params,
  searchParams,
}: {
  params: Promise<{ tenant: string }>;
  searchParams: Promise<{ q?: string; status?: string; page?: string; unclaimed?: string; incomplete?: string; org?: string; pc?: string }>;
}) {
  const { tenant: slug } = await params;
  const { q = "", status = "", page = "1", unclaimed = "", incomplete = "", org = "", pc = "" } = await searchParams;

  const access = await getTenantAccess(slug);
  if (!access) redirect("/dashboard-redirect");
  if (!hasReadAccess(access.tenantUser, "anggota")) redirect(`/app/${slug}/dashboard`);

  // IKPM Pusat bisa menyaring satu organisasi: daftar, status, dan nomor diambil dari keanggotaan organisasi itu
  const isPusat = access.tenant.tenantType === "pusat";
  const target = await resolveOrg(access.tenant.tenantType, org);
  const scope = target ?? { id: access.tenant.id, slug, name: access.tenant.name, tenantType: access.tenant.tenantType };
  const cabang = cabangFilter(access.tenant.tenantType, pc);
  const [orgOptions, cabangOptions] = isPusat ? await Promise.all([listOrgOptions(), listCabangOptions()]) : [[], []];
  const isForumTenant = scope.tenantType === "forum";
  const unclaimedOnly = unclaimed === "1";
  // Label "Data Belum Lengkap" hanya ada untuk anggota aktif di luar forum
  const incompleteOnly = incomplete === "1" && !isForumTenant && (status === "" || status === "active");

  const currentPage = parsePage(page);
  const offset = (currentPage - 1) * PAGE_SIZE;

  // Query anggota cabang ini saja — JOIN tenant_memberships
  const query = db
    .select({
      id: members.id,
      memberNumber: members.memberNumber,
      stambukNumber: members.stambukNumber,
      name: members.name,
      gender: members.gender,
      status: tenantMemberships.status,
      forumStatus: tenantMemberships.forumStatus,
      membershipNumber: tenantMemberships.membershipNumber,
      betterAuthUserId: members.betterAuthUserId,
      joinedAt: tenantMemberships.joinedAt,
    })
    .from(members)
    .innerJoin(
      tenantMemberships,
      and(
        eq(tenantMemberships.memberId, members.id),
        eq(tenantMemberships.tenantId, scope.id)
      )
    );

  // Filter kondisional — forum pakai forum_status (§ 3 docs/arsitektur-gabung-forum.md),
  // cabang/marhalah tetap status generik seperti sebelumnya (tidak berubah).
  const conditions = [];
  if (isForumTenant) {
    if (status === "pending") conditions.push(eq(tenantMemberships.forumStatus, "pending"));
    else if (status === "active") conditions.push(and(eq(tenantMemberships.forumStatus, "active"), isNotNull(members.betterAuthUserId)));
    else if (status === "pending_claim") conditions.push(and(eq(tenantMemberships.forumStatus, "active"), isNull(members.betterAuthUserId)));
    else if (status === "suspended") conditions.push(eq(tenantMemberships.forumStatus, "suspended"));
    else if (status === "rejected") conditions.push(eq(tenantMemberships.forumStatus, "rejected"));
  } else if (status && ["active", "inactive", "alumni"].includes(status)) {
    conditions.push(eq(tenantMemberships.status, status as "active" | "inactive" | "alumni"));
  }
  // Pendaftar mandiri yang belum resmi punya halaman sendiri (Anggota Pending)
  const pendingIds = (await getPendingMembers(scope.id, scope.tenantType, scope.slug)).map((p) => p.id);
  if (pendingIds.length) conditions.push(notInArray(members.id, pendingIds));

  if (cabang) conditions.push(eq(members.primaryCabangRefId, cabang));
  if (unclaimedOnly) conditions.push(isNull(members.betterAuthUserId));
  // Dipakai untuk label per baris sekaligus filter (satu query, aturan sama)
  const incompleteIds = isForumTenant ? [] : await getIncompleteMemberIds(scope.id);
  if (incompleteOnly) {
    conditions.push(incompleteIds.length ? inArray(members.id, incompleteIds) : sql`false`);
  }
  if (q) {
    conditions.push(
      or(
        ilike(members.name, `%${q}%`),
        ilike(members.stambukNumber, `%${q}%`),
        ilike(members.memberNumber, `%${q}%`)
      )
    );
  }

  const fetched = await query
    .where(conditions.length ? and(...conditions) : undefined)
    .limit(PAGE_SIZE + 1) // satu lebih: penanda masih ada halaman berikutnya
    .offset(offset)
    .orderBy(members.name);
  const rows = fetched.slice(0, PAGE_SIZE);
  const hasNext = fetched.length > PAGE_SIZE;
  const filter = { q, status, unclaimed: unclaimedOnly, incomplete: incompleteOnly, org: target?.slug, pc: cabang };

  // "Data Belum Lengkap" (§ 8 docs/arsitektur-gabung-forum.md) — murni label tampilan.
  const incompleteSet = new Set(incompleteIds);

  const statusFilters = isForumTenant
    ? FORUM_STATUS_FILTERS
    : ["", "active", "inactive", "alumni"].map((s) => ({ value: s, label: s === "" ? "Semua" : STATUS_LABEL[s] }));

  return (
    <ListPage title="Data Anggota" description={`Data anggota ${scope.name}`}
      actions={<>
          {canManageMembership(access.tenantUser) && (
            <Link
              href={membersHref(slug, { org: target?.slug, pc: cabang }).replace(`/app/${slug}/members`, `/app/${slug}/members/export`)}
              className="flex items-center gap-2 rounded-lg border border-border px-4 py-2 text-sm font-medium hover:bg-muted transition-colors"
            >
              <Download className="h-4 w-4" />
              Export
            </Link>
          )}
          {!target && <Can action="write" module="anggota">
            <Link
              href={`/app/${slug}/members/import`}
              className="flex items-center gap-2 rounded-lg border border-border px-4 py-2
                         text-sm font-medium hover:bg-muted transition-colors"
            >
              <Upload className="h-4 w-4" />
              Import Anggota
            </Link>
          </Can>}
          {!target && <Can action="write" module="anggota">
            <Link
              href={`/app/${slug}/members/new`}
              className="flex items-center gap-2 rounded-lg bg-primary px-4 py-2
                         text-sm font-medium text-primary-foreground hover:opacity-90 transition-opacity"
            >
              <UserPlus className="h-4 w-4" />
              Tambah Anggota
            </Link>
          </Can>}
      </>}>
      {isPusat && <PusatFilters path={`/app/${slug}/members`} orgs={orgOptions} cabangs={cabangOptions} org={target?.slug ?? ""} pc={cabang} />}

      {/* Filter & Search */}
      <div className="flex flex-wrap items-center gap-3">
        <form className="flex items-center gap-2">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <input
              name="q"
              defaultValue={q}
              placeholder="Cari nama / stambuk / no. anggota..."
              className="h-9 w-64 rounded-md border bg-background pl-9 pr-3 text-sm
                         focus:outline-none focus:ring-2 focus:ring-ring"
            />
          </div>
          {target && <input type="hidden" name="org" value={target.slug} />}
          {cabang && <input type="hidden" name="pc" value={cabang} />}
          {status && <input type="hidden" name="status" value={status} />}
          {unclaimedOnly && <input type="hidden" name="unclaimed" value="1" />}
          {incompleteOnly && <input type="hidden" name="incomplete" value="1" />}
          <button
            type="submit"
            className="h-9 rounded-md border bg-background px-3 text-sm hover:bg-accent transition-colors"
          >
            Cari
          </button>
          {(q || status || unclaimedOnly || incompleteOnly || target || cabang) && (
            <Link
              href={`/app/${slug}/members`}
              className="h-9 flex items-center px-3 text-sm text-muted-foreground hover:text-foreground"
            >
              Reset
            </Link>
          )}
        </form>

        {/* Filter status */}
        <div className="flex flex-wrap gap-1.5">
          {statusFilters.map((f) => (
            <Link
              key={f.value}
              href={membersHref(slug, { ...filter, status: f.value, incomplete: incompleteOnly && (f.value === "" || f.value === "active") })}
              className={`h-9 rounded-md px-3 text-sm font-medium transition-colors flex items-center
                ${status === f.value
                  ? "bg-primary text-primary-foreground"
                  : "border bg-background text-muted-foreground hover:bg-accent"
                }`}
            >
              {f.label}
            </Link>
          ))}
        </div>

        {/* Filter klaim akun — universal semua tipe tenant */}
        <Link
          href={membersHref(slug, { ...filter, unclaimed: !unclaimedOnly })}
          className={`h-9 rounded-md px-3 text-sm font-medium transition-colors flex items-center gap-1.5
            ${unclaimedOnly
              ? "bg-primary text-primary-foreground"
              : "border bg-background text-muted-foreground hover:bg-accent"
            }`}
        >
          Belum Klaim Akun
        </Link>

        {!isForumTenant && (
          <Link
            href={membersHref(slug, { ...filter, status: status === "active" ? status : "", incomplete: !incompleteOnly })}
            className={`h-9 rounded-md px-3 text-sm font-medium transition-colors flex items-center gap-1.5
              ${incompleteOnly
                ? "bg-primary text-primary-foreground"
                : "border bg-background text-muted-foreground hover:bg-accent"
              }`}
          >
            Data Belum Lengkap
          </Link>
        )}
      </div>

      <ResponsiveTable
        rows={rows} rowKey={(m) => m.id} href={(m) => `/app/${slug}/members/${m.id}`}
        empty={q || status || unclaimedOnly || incompleteOnly || cabang ? "Tidak ada anggota yang cocok." : "Belum ada anggota. Tambah yang pertama!"}
        columns={[
          { key: "name", header: "Nama", card: "title", className: "min-w-44", cell: (m) => <span className="font-medium">{m.name}</span> },
          { key: "stambuk", header: "Stambuk", cell: (m) => <span className="text-muted-foreground">{m.stambukNumber ?? "—"}</span> },
          { key: "number", header: "No. Anggota", cell: (m) => <span className="font-mono text-xs text-muted-foreground">{m.memberNumber ?? "—"}</span> },
          ...(isForumTenant ? [{ key: "forumNumber", header: "No. ID Forum", cell: (m: (typeof rows)[number]) => <span className="font-mono text-xs text-muted-foreground">{m.membershipNumber ?? "—"}</span> }] : []),
          { key: "gender", header: "L/P", cell: (m) => <span className="text-muted-foreground">{m.gender ? GENDER_LABEL[m.gender] : "—"}</span> },
          { key: "status", header: "Status", cell: (m) => {
            const hasAccount = !!m.betterAuthUserId;
            const forumStatus = m.forumStatus as ForumStatus | null;
            const badge = isForumTenant ? resolveForumStatusBadge(forumStatus, hasAccount)
              : m.status === "active" && incompleteSet.has(m.id) ? { label: "Data Belum Lengkap", colorClass: "bg-amber-100 text-amber-700" }
              : { label: STATUS_LABEL[m.status ?? "active"], colorClass: STATUS_COLOR[m.status ?? "active"] };
            return (
              <span className="flex flex-col items-start gap-1">
                <span className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-medium ${badge.colorClass}`}>{badge.label}</span>
                {shouldShowAccountBadge(isForumTenant, forumStatus, hasAccount) && <span className="inline-block rounded-full bg-muted px-2 py-0.5 text-[10px] font-medium text-muted-foreground">Belum Klaim Akun</span>}
              </span>
            );
          } },
          ...(isForumTenant && !target ? [{ key: "actions", header: "Aksi", card: "actions" as const, cell: (m: (typeof rows)[number]) => <ForumStatusActions slug={slug} memberId={m.id} forumStatus={m.forumStatus as ForumStatus | null} /> }] : []),
        ]}
      />

      {/* Pagination */}
      {(currentPage > 1 || hasNext) && (
        <div className="flex justify-end gap-2">
          {currentPage > 1 && (
            <Link
              href={membersHref(slug, { ...filter, page: currentPage - 1 })}
              className="rounded-md border bg-background px-3 py-1.5 text-sm hover:bg-accent"
            >
              ← Sebelumnya
            </Link>
          )}
          {hasNext && (
            <Link
              href={membersHref(slug, { ...filter, page: currentPage + 1 })}
              className="rounded-md border bg-background px-3 py-1.5 text-sm hover:bg-accent"
            >
              Selanjutnya →
            </Link>
          )}
        </div>
      )}
    </ListPage>
  );
}
