import { redirect } from "next/navigation";
import { activeUser } from "@/lib/tenant-user";
import { inArray } from "drizzle-orm";
import { createTenantDb, db, getSetting, user as authUser } from "@jalajogja/db";
import { hasTermAccess, isAccessEnforced } from "@/lib/dashboard-access.server";
import { AccessEnforcement } from "@/components/pengurus/access-enforcement";
import { getTenantAccess } from "@/lib/tenant";
import { canManageMembership } from "@/lib/permissions";
import { parseTermYears, TERM_YEARS_KEY } from "@/lib/officer-term";
import { TermYearsForm } from "@/components/pengurus/term-years-form";

export default async function PengaturanPengurusPage({ params }: { params: Promise<{ tenant: string }> }) {
  const { tenant: slug } = await params;
  const access = await getTenantAccess(slug);
  if (!access) redirect("/app/login");
  if (!canManageMembership(access.tenantUser)) redirect(`/app/${slug}/pengurus`);

  const tenantDb = createTenantDb(slug);
  const years = parseTermYears(await getSetting(tenantDb, TERM_YEARS_KEY, "general"));

  // Siapa yang tertutup bila penegakan menyala
  const users = await tenantDb.db.select().from(tenantDb.schema.users).where(activeUser(tenantDb.schema));
  const allowed = await Promise.all(users.map((u) => hasTermAccess(tenantDb, u)));
  const blockedIds = users.filter((_, i) => !allowed[i]).map((u) => u.betterAuthUserId);
  const affected = blockedIds.length
    ? await db.select({ name: authUser.name, email: authUser.email }).from(authUser).where(inArray(authUser.id, blockedIds))
    : [];

  return (
    <div className="max-w-xl space-y-4 p-6">
      <div>
        <h1 className="text-xl font-semibold">Masa Kepengurusan</h1>
        <p className="mt-0.5 text-sm text-muted-foreground">
          Lama satu periode, dipakai untuk mengisi tanggal selesai saat membuat periode baru.
        </p>
      </div>
      <TermYearsForm slug={slug} initial={years} />
      <AccessEnforcement
        slug={slug}
        enabled={await isAccessEnforced(tenantDb)}
        isOwner={access.tenantUser.role === "owner"}
        affected={affected}
      />
    </div>
  );
}
