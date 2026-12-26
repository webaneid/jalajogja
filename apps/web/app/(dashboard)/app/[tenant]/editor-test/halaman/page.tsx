import { redirect } from "next/navigation";
import { getTenantAccess } from "@/lib/tenant";
import { PagedEditorTest } from "./paged-editor-test";

export default async function PagedEditorTestPage({ params }: { params: Promise<{ tenant: string }> }) {
  const { tenant: slug } = await params;
  if (!(await getTenantAccess(slug))) redirect("/app/login");
  return <PagedEditorTest />;
}
