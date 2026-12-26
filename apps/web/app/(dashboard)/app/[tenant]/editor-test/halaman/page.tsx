import { redirect } from "next/navigation";
import { createTenantDb, getSettings } from "@jalajogja/db";
import { getTenantAccess } from "@/lib/tenant";
import { PagedEditorTest } from "./paged-editor-test";

export default async function PagedEditorTestPage({ params }: { params: Promise<{ tenant: string }> }) {
  const { tenant: slug } = await params;
  if (!(await getTenantAccess(slug))) redirect("/app/login");
  // Nilai awal = pengaturan surat tenant ini
  const general = await getSettings(createTenantDb(slug), "general");
  const c = (general["letter_config"] ?? {}) as Record<string, unknown>;
  const num = (v: unknown, d: number) => (typeof v === "number" ? v : d);
  const url = (v: unknown) => (typeof v === "string" && /^https?:\/\//.test(v) ? v : "");
  return (
    <PagedEditorTest
      margins={{ top: num(c.margin_top, 20), right: num(c.margin_right, 20), bottom: num(c.margin_bottom, 20), left: num(c.margin_left, 25) }}
      kopUrl={url(c.header_image_url)}
      footerUrl={url(c.footer_image_url)}
    />
  );
}
