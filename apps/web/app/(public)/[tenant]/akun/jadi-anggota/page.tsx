// Akun publik upgrade menjadi anggota — docs/rencana-akun-naik-anggota.md
import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { eq } from "drizzle-orm";
import { auth } from "@/lib/auth";
import { db, tenants } from "@jalajogja/db";
import { resolveBaseUrl } from "@/lib/resolve-base-url";
import { getUpgradableProfile, findUpgradeCandidate } from "@/lib/upgrade-member.server";
import { displayPhone } from "@/lib/phone";
import { JadiAnggotaForm } from "./jadi-anggota-form";

export default async function JadiAnggotaPage({ params }: { params: Promise<{ tenant: string }> }) {
  const { tenant: slug } = await params;
  const baseUrl = await resolveBaseUrl(slug);
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user) redirect(`${baseUrl}/login?redirect=${baseUrl}/akun/jadi-anggota`);

  const profile = await getUpgradableProfile(session.user.id);
  if (!profile) redirect(`${baseUrl}/akun`); // sudah anggota

  const [tenant] = await db.select({ name: tenants.name }).from(tenants).where(eq(tenants.slug, slug)).limit(1);

  return (
    <JadiAnggotaForm
      slug={slug}
      baseUrl={baseUrl}
      tenantName={tenant?.name ?? slug}
      name={profile.name}
      email={profile.email}
      phone={displayPhone(profile.phone)}
      candidate={await findUpgradeCandidate(profile, session.user.id)}
    />
  );
}
