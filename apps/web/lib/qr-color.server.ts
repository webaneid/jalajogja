import "server-only";
// Warna semua kode QR = warna primer tenant (digelapkan bila perlu di generateQrDataUrl).
import { createTenantDb, getSettings } from "@jalajogja/db";
import { safeHexColor } from "@/lib/letter-safety";

export async function tenantQrColor(slug: string) {
  const display = await getSettings(createTenantDb(slug), "display");
  return safeHexColor(display["primary_color"], "#166534");
}
