import { redirect } from "next/navigation";
import { getTenantAccess } from "@/lib/tenant";

// Akun publik bukan urusan IKPM Pusat: menu disembunyikan dan alamat langsungnya dialihkan
export default async function AccountsLayout({ params, children }: {
  params: Promise<{ tenant: string }>; children: React.ReactNode;
}) {
  const { tenant: slug } = await params;
  const access = await getTenantAccess(slug);
  if (access?.tenant.tenantType === "pusat") redirect(`/app/${slug}/dashboard`);
  return children;
}
