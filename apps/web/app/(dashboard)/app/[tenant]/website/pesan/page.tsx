import { getTenantAccess } from "@/lib/tenant";
import { redirect } from "next/navigation";
import { createTenantDb } from "@jalajogja/db";
import { desc, eq } from "drizzle-orm";
import { ResponsiveTable } from "@/components/ui/responsive-table";
import { ListPage } from "@/components/dashboard/list-page";
import { Badge } from "@/components/ui/badge";
import { MarkReadButton } from "./mark-read-button";
import { displayPhone } from "@/lib/phone";

export default async function PesanPage({
  params,
}: {
  params: Promise<{ tenant: string }>;
}) {
  const { tenant: slug } = await params;
  const access = await getTenantAccess(slug);
  if (!access) redirect("/app/login");

  const { db, schema } = createTenantDb(slug);

  const submissions = await db
    .select({
      id:        schema.contactSubmissions.id,
      pageId:    schema.contactSubmissions.pageId,
      name:      schema.contactSubmissions.name,
      email:     schema.contactSubmissions.email,
      phone:     schema.contactSubmissions.phone,
      message:   schema.contactSubmissions.message,
      isRead:    schema.contactSubmissions.isRead,
      createdAt: schema.contactSubmissions.createdAt,
      pageTitle: schema.pages.title,
    })
    .from(schema.contactSubmissions)
    .leftJoin(schema.pages, eq(schema.pages.id, schema.contactSubmissions.pageId))
    .orderBy(desc(schema.contactSubmissions.createdAt))
    .limit(100);

  const unreadCount = submissions.filter((s) => !s.isRead).length;

  return (
    <ListPage title="Pesan Masuk" description={unreadCount > 0 ? `${unreadCount} belum dibaca` : `${submissions.length} pesan`}>
      <ResponsiveTable
        rows={submissions} rowKey={(s) => s.id} empty="Belum ada pesan dari halaman kontak."
        columns={[
          { key: "name", header: "Pengirim", card: "title", cell: (s) => (
            <>
              <span className="font-medium">{s.name}</span>
              {!s.isRead && <Badge variant="default" className="ml-2 px-1.5 py-0 text-[10px]">Baru</Badge>}
            </>
          ) },
          { key: "contact", header: "Kontak", cell: (s) => (
            <span className="text-muted-foreground">
              {s.email && <span className="block break-all">{s.email}</span>}
              {s.phone && <span className="block">{displayPhone(s.phone)}</span>}
            </span>
          ) },
          { key: "message", header: "Pesan", className: "min-w-64", cell: (s) => <span className="whitespace-pre-wrap">{s.message}</span> },
          { key: "page", header: "Halaman", cell: (s) => <span className="text-muted-foreground">{s.pageTitle ?? "—"}</span> },
          { key: "time", header: "Waktu", cell: (s) => (
            <span className="text-muted-foreground">
              {new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Jakarta" }).format(s.createdAt)}
            </span>
          ) },
          { key: "actions", header: "", card: "actions", cell: (s) => (s.isRead ? null : <MarkReadButton slug={slug} id={s.id} />) },
        ]}
      />
    </ListPage>
  );
}
