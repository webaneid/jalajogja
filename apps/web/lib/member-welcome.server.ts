import "server-only";

// Pesan setelah anggota selesai melengkapi data: SATU saja — "Keanggotaan Aktif" bila sudah aktif,
// selain itu "Selamat Datang". Sekali seumur hidup (members.welcomeSentAt).
import { and, eq } from "drizzle-orm";
import { db, members, contacts, tenants, tenantMemberships, createTenantDb } from "@jalajogja/db";
import { notifyWa, waAppUrl } from "@/lib/wa-notify";
import { notifyMembershipActivated } from "@/lib/membership-activated.server";
import { checkMemberEligibility } from "@/lib/member-eligibility";
import { enabledModuleList } from "@/lib/ekosistem-modules";
import { getEnabledEkosistemModules } from "@/lib/ekosistem-modules.server";

export async function notifyProfileCompleted(memberId: string, slug: string): Promise<void> {
  // slug datang dari browser → hanya tenant yang benar-benar ada
  const [tenant] = await db.select({ id: tenants.id, type: tenants.tenantType }).from(tenants)
    .where(and(eq(tenants.slug, slug), eq(tenants.isActive, true))).limit(1);
  if (!tenant) return;

  const [m] = await db
    .select({
      name: members.name, memberNumber: members.memberNumber, welcomeSentAt: members.welcomeSentAt,
      phone: contacts.phone, whatsapp: contacts.whatsapp, email: contacts.email,
    })
    .from(members).innerJoin(contacts, eq(contacts.id, members.contactId))
    .where(eq(members.id, memberId)).limit(1);
  if (!m || m.welcomeSentAt) return;
  const phone = m.whatsapp || m.phone || null;
  if (!phone && !m.email) return;

  const tenantDb = createTenantDb(slug);
  const [row] = await db.select({ status: tenantMemberships.status, forumStatus: tenantMemberships.forumStatus })
    .from(tenantMemberships)
    .where(and(eq(tenantMemberships.tenantId, tenant.id), eq(tenantMemberships.memberId, memberId))).limit(1);
  let aktif = row?.status === "active" && (tenant.type !== "forum" || row.forumStatus === "active");
  if (aktif && tenant.type !== "forum") {
    const modules = enabledModuleList(await getEnabledEkosistemModules(tenantDb));
    aktif = (await checkMemberEligibility(memberId, modules)).eligible;
  }

  // Penanda juga dipakai cron pengingat lengkapi profil, jadi tetap diisi pada kedua cabang
  await db.update(members).set({ welcomeSentAt: new Date(), welcomeSentTenantSlug: slug }).where(eq(members.id, memberId));

  if (aktif) {
    void notifyMembershipActivated({ slug, memberId });
    return;
  }
  void notifyWa({
    slug, tenantDb, event: "member_welcome", phone, email: m.email,
    vars: { name: m.name, memberNumber: m.memberNumber ?? "-", profileUrl: await waAppUrl(slug, "/akun") },
  });
}
