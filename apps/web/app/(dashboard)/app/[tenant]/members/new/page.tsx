import { redirect } from "next/navigation";
import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import { createTenantDb, getSettings } from "@jalajogja/db";
import { getTenantAccess } from "@/lib/tenant";
import { canEdit } from "@/lib/permissions";
import { NewMemberForm } from "./new-member-form";

export default async function NewMemberPage({
  params,
}: {
  params: Promise<{ tenant: string }>;
}) {
  const { tenant: slug } = await params;

  const access = await getTenantAccess(slug);
  if (!access) redirect("/dashboard-redirect");
  if (!canEdit(access.tenantUser, "anggota")) redirect(`/app/${slug}/dashboard`);

  // Provinsi cabang untuk isian awal alamat, sama seperti /akun
  const contact = await getSettings(createTenantDb(slug), "contact");
  const tenantProvinceId = (contact.contact_address as { provinceId?: number } | undefined)?.provinceId ?? null;

  return (
    <div className="p-6">
      {/* Breadcrumb */}
      <Link
        href={`/app/${slug}/members`}
        className="mb-4 flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
      >
        <ChevronLeft className="h-4 w-4" /> Kembali ke Daftar Anggota
      </Link>

      <h1 className="mb-8 text-2xl font-bold">Tambah Anggota Baru</h1>

      <div className="max-w-2xl">
        <NewMemberForm tenantProvinceId={tenantProvinceId} />
      </div>
    </div>
  );
}
