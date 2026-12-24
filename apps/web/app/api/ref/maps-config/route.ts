// Konfigurasi peta untuk form isian pin. Key Maps memang terlihat di browser (dipakai juga di /statistik);
// pengamannya pembatasan domain + API + kuota di Google Cloud.
import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db, refRegencies } from "@jalajogja/db";
import { auth } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  // Hanya untuk form isian (anggota/admin yang sudah login)
  const session = await auth.api.getSession({ headers: req.headers });
  if (!session?.user) return NextResponse.json({ error: "Login diperlukan." }, { status: 401 });
  const apiKey = process.env.GOOGLE_MAPS_API_KEY ?? null;
  const mapId = process.env.GOOGLE_MAPS_MAP_ID || "DEMO_MAP_ID";
  const id = Number(req.nextUrl.searchParams.get("regencyId"));
  let center: { lat: number; lng: number } | null = null;
  if (Number.isInteger(id) && id > 0 && id < 1_000_000) {
    try {
      const [r] = await db.select({ lat: refRegencies.latitude, lng: refRegencies.longitude })
        .from(refRegencies).where(eq(refRegencies.id, id)).limit(1);
      if (r?.lat != null && r.lng != null) center = { lat: Number(r.lat), lng: Number(r.lng) };
    } catch (err) {
      console.error("[GET /api/ref/maps-config]", err);
    }
  }
  return NextResponse.json({ apiKey, mapId, center });
}
