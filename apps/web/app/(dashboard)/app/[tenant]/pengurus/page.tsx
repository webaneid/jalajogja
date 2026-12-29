import { HistoryEntries } from "@/components/pengurus/history-entries";
import { listHistory } from "@/lib/officer-history.server";
import { divisionRows } from "@/lib/officer-board";
import { Can } from "@/components/dashboard/permission-context";
import { createTenantDb, db, members, tenantMemberships } from "@jalajogja/db";
import { getTenantAccess } from "@/lib/tenant";
import { redirect } from "next/navigation";
import { canManageMembership, hasReadAccess } from "@/lib/permissions";
import { listTerms } from "@/lib/officer-term.server";
import { TermPicker } from "@/components/pengurus/term-picker";
import { eq, inArray } from "drizzle-orm";
import Link from "next/link";
import { Plus, UserCheck, UserX, PenLine } from "lucide-react";

function formatDate(d: string | null | undefined) {
  if (!d) return "sekarang";
  return new Date(d).toLocaleDateString("id-ID", { day: "2-digit", month: "short", year: "numeric" });
}

export default async function PengurusPage({
  params,
  searchParams,
}: {
  params: Promise<{ tenant: string }>;
  searchParams: Promise<{ term?: string }>;
}) {
  const { tenant: slug } = await params;
  const { term: termParam } = await searchParams;
  const access = await getTenantAccess(slug);
  if (!access) redirect("/app/login");
  if (!hasReadAccess(access.tenantUser, "pengurus")) redirect(`/app/${slug}/dashboard`);

  const tenantHandle = createTenantDb(slug);
  const { db: tenantDb, schema } = tenantHandle;
  const terms = await listTerms(tenantHandle);
  const term = terms.find((t) => t.id === termParam) ?? terms.find((t) => t.status === "active") ?? terms[0];
  if (!term) {
    return (
      <div className="p-6">
        <div className="rounded-lg border border-dashed border-border py-16 text-center">
          <p className="text-sm text-muted-foreground">Belum ada periode kepengurusan.</p>
          {canManageMembership(access.tenantUser) && (
            <Link href={`/app/${slug}/pengurus/periode/baru`} className="mt-2 inline-block text-sm text-primary hover:underline">
              Buat periode pertama
            </Link>
          )}
        </div>
      </div>
    );
  }
  const open = term.status !== "closed" || canManageMembership(access.tenantUser);
  const history = await listHistory(slug, term.id);

  // Fetch semua officer + division
  const officers = await tenantDb
    .select({
      id:          schema.officers.id,
      memberId:    schema.officers.memberId,
      divisionId:  schema.officers.divisionId,
      position:    schema.officers.position,
      periodStart: schema.officers.periodStart,
      periodEnd:   schema.officers.periodEnd,
      isActive:    schema.officers.isActive,
      canSign:     schema.officers.canSign,
      sortOrder:   schema.officers.sortOrder,
    })
    .from(schema.officers)
    .where(eq(schema.officers.termId, term.id))
    .orderBy(schema.officers.sortOrder, schema.officers.position);

  // Fetch semua division
  const divisions = await tenantDb
    .select({
      id:   schema.divisions.id,
      name: schema.divisions.name,
      code: schema.divisions.code,
      parentId:  schema.divisions.parentId,
      sortOrder: schema.divisions.sortOrder,
    })
    .from(schema.divisions)
    .where(eq(schema.divisions.termId, term.id));

  // Fetch data member dari public.members
  const memberIds = [...new Set(officers.map((o) => o.memberId))];
  const memberMap = new Map<string, { name: string; photoUrl: string | null; memberNumber: string | null }>();

  if (memberIds.length > 0) {
    const memberRows = await db
      .select({
        id:           members.id,
        name:         members.name,
        photoUrl:     members.photoUrl,
        memberNumber: members.memberNumber,
      })
      .from(members)
      .where(inArray(members.id, memberIds));

    memberRows.forEach((m) => memberMap.set(m.id, m));
  }

  const divisionMap = new Map(divisions.map((d) => [d.id, d]));

  // Kelompokkan officer per divisi
  const grouped = new Map<string | null, typeof officers>();
  officers.forEach((o) => {
    const key = o.divisionId ?? null;
    if (!grouped.has(key)) grouped.set(key, []);
    grouped.get(key)!.push(o);
  });

  const orderedGroups: Array<{ divisionId: string | null; divisionName: string; divisionCode: string | null; officers: typeof officers }> = [];

  // Urutannya sama dengan susunan publik (§ 14): tanpa divisi paling atas, lalu nomor urut divisi
  const noDivision = grouped.get(null) ?? [];
  if (noDivision.length > 0) {
    orderedGroups.push({ divisionId: null, divisionName: "Tanpa Divisi", divisionCode: null, officers: noDivision });
  }
  divisionRows(divisions).flat().forEach((div) => {
    const list = grouped.get(div.id) ?? [];
    orderedGroups.push({ divisionId: div.id, divisionName: div.name, divisionCode: div.code, officers: list });
  });

  const totalActive   = officers.filter((o) => o.isActive).length;
  const totalInactive = officers.length - totalActive;

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold">Daftar Pengurus</h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            {totalActive} aktif · {totalInactive} non-aktif
          </p>
        </div>
        {open && <Can action="write" module="pengurus">
          <Link
            href={`/app/${slug}/pengurus/new?term=${term.id}`}
            className="inline-flex items-center gap-2 rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90"
          >
            <Plus className="h-4 w-4" />
            Tambah Pengurus
          </Link>
        </Can>}
      </div>

      <TermPicker slug={slug} path="pengurus" terms={terms} value={term.id} />
      {term.status === "draft" && <p className="text-sm text-amber-700">Periode ini belum mulai — berlaku otomatis pada tanggal mulainya.</p>}
      {term.status === "closed" && <p className="text-sm text-muted-foreground">Arsip: untuk dokumentasi, tidak memberi akses.</p>}

      {/* List per divisi */}
      {officers.length === 0 ? (
        <div className="rounded-lg border border-dashed border-border py-16 text-center">
          <p className="text-sm text-muted-foreground">Belum ada pengurus.</p>
          {open && <Can action="write" module="pengurus">
            <Link href={`/app/${slug}/pengurus/new?term=${term.id}`} className="mt-2 inline-block text-sm text-primary hover:underline">
              Tambah pengurus pertama
            </Link>
          </Can>}
        </div>
      ) : (
        <div className="space-y-6">
          {orderedGroups.map((group) => (
            group.officers.length === 0 ? null : (
              <div key={group.divisionId ?? "none"}>
                <div className="flex items-center gap-2 mb-3">
                  <h2 className="text-sm font-semibold">{group.divisionName}</h2>
                  {group.divisionCode && (
                    <span className="rounded bg-muted px-1.5 py-0.5 text-xs font-mono text-muted-foreground">
                      {group.divisionCode}
                    </span>
                  )}
                </div>

                <div className="rounded-lg border border-border divide-y divide-border overflow-hidden">
                  {group.officers.map((officer) => {
                    const member = memberMap.get(officer.memberId);
                    return (
                      <div key={officer.id} className="flex items-center gap-4 px-4 py-3 hover:bg-muted/20">
                        {/* Avatar */}
                        <div className="w-9 h-9 rounded-full bg-muted shrink-0 overflow-hidden flex items-center justify-center text-sm font-medium text-muted-foreground">
                          {member?.photoUrl
                            ? <img src={member.photoUrl} alt={member.name} className="w-full h-full object-cover" />
                            : (member?.name?.[0] ?? "?")}
                        </div>

                        {/* Info */}
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium truncate">{member?.name ?? "—"}</p>
                          <p className="text-xs text-muted-foreground">
                            {officer.position}
                            {member?.memberNumber && (
                              <span className="ml-2 font-mono">#{member.memberNumber}</span>
                            )}
                          </p>
                          <p className="text-xs text-muted-foreground mt-0.5">
                            {formatDate(officer.periodStart)} — {formatDate(officer.periodEnd)}
                          </p>
                        </div>

                        {/* Badge */}
                        <div className="flex items-center gap-2 shrink-0">
                          {officer.canSign && (
                            <span className="rounded-full bg-blue-100 text-blue-700 px-2 py-0.5 text-xs font-medium">
                              Penandatangan
                            </span>
                          )}
                          {officer.isActive
                            ? <UserCheck className="h-4 w-4 text-green-600" />
                            : <UserX    className="h-4 w-4 text-zinc-400" />
                          }
                        </div>

                        {/* Edit */}
                        <Link
                          href={`/app/${slug}/pengurus/${officer.id}/edit`}
                          className="text-muted-foreground hover:text-foreground transition-colors shrink-0"
                        >
                          <PenLine className="h-4 w-4" />
                        </Link>
                      </div>
                    );
                  })}
                </div>
              </div>
            )
          ))}
        </div>
      )}

      {(term.status === "closed" || history.length > 0) && (
        <HistoryEntries slug={slug} termId={term.id} entries={history}
          canManage={canManageMembership(access.tenantUser)} canAdd={term.status === "closed"} />
      )}
    </div>
  );
}
