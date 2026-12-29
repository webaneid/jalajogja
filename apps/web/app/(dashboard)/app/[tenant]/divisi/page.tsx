import { redirect } from "next/navigation";
import { createTenantDb } from "@jalajogja/db";
import { getTenantAccess } from "@/lib/tenant";
import { hasReadAccess } from "@/lib/permissions";
import { listTerms } from "@/lib/officer-term.server";

// Alamat lama: divisi sekarang berada di dalam periode.
export default async function DivisiPage({ params }: { params: Promise<{ tenant: string }> }) {
  const { tenant: slug } = await params;
  const access = await getTenantAccess(slug);
  if (!access) redirect("/app/login");
  if (!hasReadAccess(access.tenantUser, "pengurus")) redirect(`/app/${slug}/dashboard`);
  const terms = await listTerms(createTenantDb(slug));
  const term = terms.find((t) => t.status === "active") ?? terms[0];
  redirect(term ? `/app/${slug}/pengurus/periode/${term.id}/divisi` : `/app/${slug}/pengurus/periode`);
}
