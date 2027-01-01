export const dynamic = "force-dynamic";
// POST multipart → kirim / perbaiki pengajuan organisasi. Pemohon = pemilik sesi.
import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { isOwnHost } from "@/lib/is-own-host";
import { checkRateLimit, rateLimitGuard } from "@/lib/rate-limit";
import { submitApplication } from "@/lib/tenant-application.server";

const MAX_BODY = 9 * 1024 * 1024;
const fail = (error: string, status = 400) => NextResponse.json({ error }, { status });

export async function POST(req: NextRequest) {
  const blocked = rateLimitGuard(req, "pengajuan", 10, 10 * 60_000);
  if (blocked) return blocked;
  const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host") ?? "";
  if (!isOwnHost(host)) return fail("Tidak ditemukan.", 404);
  // Unggahan berkas: asal harus situs ini sendiri
  let origin = "";
  try { origin = new URL(req.headers.get("origin") ?? "").host; } catch { /* kosong = ditolak */ }
  if (origin !== host) return fail("Permintaan ditolak.", 403);
  if (Number(req.headers.get("content-length") ?? 0) > MAX_BODY) return fail("Berkas terlalu besar.", 413);

  const session = await auth.api.getSession({ headers: req.headers });
  if (!session?.user) return fail("Silakan masuk lebih dulu.", 401);
  if (!checkRateLimit(`pengajuan:${session.user.id}`, 5, 10 * 60_000).allowed) return fail("Terlalu banyak percobaan. Coba lagi nanti.", 429);

  try {
    const form = await req.formData();
    const get = (k: string) => (typeof form.get(k) === "string" ? (form.get(k) as string) : "");
    const upload = form.get("file");
    const file = upload instanceof File && upload.size > 0 ? upload : null;
    if (file && file.size > 8 * 1024 * 1024) return fail("Berkas terlalu besar.", 413);

    const error = await submitApplication(session.user.id, {
      type: get("type"), name: get("name"), slug: get("slug"), refCabangId: get("refCabangId"),
      marhalahYear: get("marhalahYear"), marhalahPeriod: get("marhalahPeriod"), position: get("position"),
      stambuk: get("stambuk"), domain: get("domain"), note: get("note"), agreed: get("agreed") === "true",
      file: file ? Buffer.from(await file.arrayBuffer()) : null, fileName: file?.name ?? "",
    });
    return error ? fail(error) : NextResponse.json({ ok: true });
  } catch (err) {
    console.error("[daftar/pengajuan]", err);
    return fail("Gagal mengirim pengajuan. Coba lagi.", 500);
  }
}
