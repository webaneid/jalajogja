import { redirect } from "next/navigation";
import { getTenantAccess } from "@/lib/tenant";
import { canEdit } from "@/lib/permissions";
import { ProgramForm } from "@/components/program/program-form";

export default async function ProgramBaruPage({ params }: { params: Promise<{ tenant: string }> }) {
  const { tenant: slug } = await params;
  const access = await getTenantAccess(slug);
  if (!access) redirect("/app/login");
  if (!canEdit(access.tenantUser, "anggota")) redirect(`/app/${slug}/members/sinergi/program`);
  return (
    <div className="p-4 md:p-6 max-w-3xl space-y-5">
      <h1 className="text-2xl font-bold">Program Baru</h1>
      <ProgramForm
        slug={slug}
        programId={null}
        canDeleteProgram={false}
        initial={{ title: "", slug: "", excerpt: "", content: null, coverId: null, coverUrl: null, status: "draft", categories: [] }}
      />
    </div>
  );
}
