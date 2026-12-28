import { redirect } from "next/navigation";
import { getTenantAccess } from "@/lib/tenant";
import { canWrite } from "@/lib/permissions";
import { RecordLetterScreen } from "@/components/letters/record-letter-screen";

export default async function SuratKeluarLamaPage({ params }: { params: Promise<{ tenant: string }> }) {
  const { tenant: slug } = await params;
  const access = await getTenantAccess(slug);
  if (!access) redirect("/app/login");
  if (!canWrite(access.tenantUser, "surat")) redirect(`/app/${slug}/dashboard`);

  return <RecordLetterScreen slug={slug} direction="outgoing" isArchive={true} />;
}
