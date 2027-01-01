export const dynamic = "force-dynamic";
import { NextRequest, NextResponse } from "next/server";
import { getPlatformSessionFromRequest } from "@/lib/platform-auth";
import { getPrivate } from "@/lib/minio";
import { APPLICATION_BUCKET, getApplication } from "@/lib/tenant-application.server";

// Dokumen pengajuan berisi data pribadi: hanya owner/admin platform
export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await getPlatformSessionFromRequest(req);
  if (!session || session.role === "staff") return NextResponse.json({ error: "Tidak ada akses." }, { status: 401 });
  const app = await getApplication((await params).id);
  if (!app?.fileKey) return NextResponse.json({ error: "Tidak ditemukan." }, { status: 404 });

  const body = await getPrivate(APPLICATION_BUCKET, app.fileKey);
  const ext = app.fileMime === "application/pdf" ? "pdf" : "webp";
  return new NextResponse(new Uint8Array(body), {
    headers: {
      "Content-Type": app.fileMime ?? "application/octet-stream",
      "Content-Disposition": `inline; filename="dokumen-${app.slug}.${ext}"`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
