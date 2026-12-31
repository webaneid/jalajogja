import { ListPage } from "@/components/dashboard/list-page";
import { ResponsiveTable } from "@/components/ui/responsive-table";
import { Can } from "@/components/dashboard/permission-context";
import Link from "next/link";
import { redirect } from "next/navigation";
import { desc, eq, ilike, or, and, isNotNull, inArray } from "drizzle-orm";
import { Eye, Plus } from "lucide-react";
import { db, profiles, createTenantDb } from "@jalajogja/db";
import { getTenantAccess } from "@/lib/tenant";
import { hasReadAccess } from "@/lib/permissions";
import { displayPhone } from "@/lib/phone";

const PAGE_SIZE = 20;


export default async function AkunPage({
  params,
  searchParams,
}: {
  params:       Promise<{ tenant: string }>;
  searchParams: Promise<{ q?: string; page?: string }>;
}) {
  const { tenant: slug } = await params;
  const { q = "", page = "1" } = await searchParams;

  const access = await getTenantAccess(slug);
  if (!access) redirect("/dashboard-redirect");
  if (!hasReadAccess(access.tenantUser, "anggota")) redirect(`/app/${slug}/dashboard`);

  const tenantId    = access.tenant.id;
  const currentPage = Math.max(1, parseInt(page));
  const offset      = (currentPage - 1) * PAGE_SIZE;

  // ── Ambil profile_id yang pernah bertransaksi di tenant ini ──────────────
  const { db: tenantDb, schema } = createTenantDb(slug);

  const invoiceRows = await tenantDb
    .selectDistinct({ profileId: schema.invoices.profileId })
    .from(schema.invoices)
    .where(isNotNull(schema.invoices.profileId));

  const profileIds = invoiceRows
    .map((r) => r.profileId)
    .filter((id): id is string => id !== null);

  // ── baseWhere: punya transaksi di sini ATAU didaftarkan dari sini ─────────
  const byTransaction  = profileIds.length > 0 ? inArray(profiles.id, profileIds) : undefined;
  const byRegistration = eq(profiles.registeredAtTenant, tenantId);
  const baseWhere      = byTransaction ? or(byTransaction, byRegistration)! : byRegistration;

  const searchWhere = q.trim()
    ? or(
        ilike(profiles.name,  `%${q.trim()}%`),
        ilike(profiles.email, `%${q.trim()}%`),
        ilike(profiles.phone, `%${q.trim()}%`),
      )
    : undefined;

  const finalWhere = searchWhere ? and(baseWhere, searchWhere) : baseWhere;

  const [rows, countRows] = await Promise.all([
    db
      .select({
        id:        profiles.id,
        name:      profiles.name,
        email:     profiles.email,
        phone:     profiles.phone,
        createdAt: profiles.createdAt,
      })
      .from(profiles)
      .where(finalWhere)
      .orderBy(desc(profiles.createdAt))
      .limit(PAGE_SIZE)
      .offset(offset),

    db
      .select({ id: profiles.id })
      .from(profiles)
      .where(finalWhere),
  ]);

  const total      = countRows.length;
  const totalPages = Math.ceil(total / PAGE_SIZE);

  return (
    <ListPage title="Akun Publik" description="Pengguna umum yang pernah bertransaksi atau didaftarkan di cabang ini."
      actions={<Can action="write" module="anggota">
          <Link
            href={`/app/${slug}/accounts/new`}
            className="inline-flex items-center gap-1.5 rounded-md bg-primary px-3 py-1.5 text-sm font-medium text-primary-foreground hover:bg-primary/90 transition-colors"
          >
            <Plus className="h-4 w-4" />
            Tambah Akun
          </Link>
        </Can>}>

      {/* Search */}
      <form method="GET" className="flex gap-2 max-w-sm">
        <input
          type="text"
          name="q"
          defaultValue={q}
          placeholder="Cari nama / email / nomor HP..."
          className="flex-1 rounded-md border border-input bg-background px-3 py-1.5 text-sm focus:outline-none focus:ring-1 focus:ring-ring"
        />
        <button
          type="submit"
          className="rounded-md bg-primary px-3 py-1.5 text-sm font-medium text-primary-foreground hover:bg-primary/90"
        >
          Cari
        </button>
        {q && (
          <Link
            href={`/app/${slug}/accounts`}
            className="rounded-md border border-border px-3 py-1.5 text-sm text-muted-foreground hover:text-foreground"
          >
            Reset
          </Link>
        )}
      </form>

      <ResponsiveTable
        rows={rows} rowKey={(r) => r.id} href={(r) => `/app/${slug}/accounts/${r.id}`}
        empty={q ? "Tidak ada hasil untuk pencarian ini." : "Belum ada akun publik. Klik \"Tambah Akun\" untuk menambahkan."}
        columns={[
          { key: "name", header: "Nama", card: "title", className: "min-w-44", cell: (r) => <span className="font-medium">{r.name}</span> },
          { key: "email", header: "Email", cell: (r) => <span className="break-all text-muted-foreground">{r.email}</span> },
          { key: "phone", header: "Nomor HP", cell: (r) => <span className="text-muted-foreground">{displayPhone(r.phone)}</span> },
          { key: "date", header: "Terdaftar", cell: (r) => <span className="text-muted-foreground">{new Intl.DateTimeFormat("id-ID", { day: "2-digit", month: "short", year: "numeric" }).format(new Date(r.createdAt))}</span> },
          { key: "actions", header: "", card: "actions", cell: (r) => <Link href={`/app/${slug}/accounts/${r.id}`} className="flex items-center gap-1 text-xs text-muted-foreground transition-colors hover:text-foreground"><Eye className="h-3.5 w-3.5" />Detail</Link> },
        ]}
      />

      {/* Pagination + total */}
      <div className="flex items-center justify-between text-sm text-muted-foreground">
        <span>{total} akun ditemukan</span>
        {totalPages > 1 && (
          <div className="flex gap-1">
            {Array.from({ length: totalPages }, (_, i) => i + 1).map((p) => {
              const sp = new URLSearchParams();
              if (q) sp.set("q", q);
              if (p > 1) sp.set("page", String(p));
              return (
                <Link
                  key={p}
                  href={`/app/${slug}/accounts${sp.size ? `?${sp}` : ""}`}
                  className={`rounded-md px-2.5 py-1 border text-xs ${
                    p === currentPage
                      ? "bg-foreground text-background border-foreground"
                      : "border-border hover:bg-muted/40"
                  }`}
                >
                  {p}
                </Link>
              );
            })}
          </div>
        )}
      </div>
    </ListPage>
  );
}
