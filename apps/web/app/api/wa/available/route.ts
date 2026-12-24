export const dynamic = "force-dynamic";
// GET /api/wa/available?slug={slug}
// Cek apakah WA gateway aktif untuk tenant ini + toggle OTP mana yang diaktifkan.
// Dipakai oleh register form, forgot-password, dan login form untuk memutuskan apakah
// tampilkan OTP step / tab WhatsApp OTP.
// Endpoint publik — tidak butuh auth, aman karena hanya return boolean.

import { NextRequest, NextResponse } from "next/server";
import { createTenantDb, getSettings, db, tenants } from "@jalajogja/db";
import { eq } from "drizzle-orm";
import type { WaNotifConfig } from "@/lib/whatsapp";
import { isPlatformMailConfigured } from "@/lib/mail";

export async function GET(request: NextRequest) {
  const slug = request.nextUrl.searchParams.get("slug");
  if (!slug) return NextResponse.json({ available: false });

  const [tenantRow] = await db.select({ id: tenants.id, isActive: tenants.isActive })
    .from(tenants).where(eq(tenants.slug, slug)).limit(1);
  if (!tenantRow?.isActive) return NextResponse.json({ available: false });

  try {
    const tenantClient = createTenantDb(slug);
    const settings     = await getSettings(tenantClient, "notif");
    const config       = settings["whatsapp_config"] as WaNotifConfig | undefined;

    const available     = !!(config?.device_id && config.verified);
    const registerOtp   = available && !!(config?.notifications?.otp_register);
    // Login & reset tetap ditawarkan bila WhatsApp mati: kodenya dikirim ke email
    const emailFallback = isPlatformMailConfigured();
    const resetOtp      = emailFallback || (available && !!(config?.notifications?.otp_reset_password));
    const loginOtp      = emailFallback || (available && !!(config?.notifications?.otp_login));

    return NextResponse.json({ available, registerOtp, resetOtp, loginOtp });
  } catch {
    return NextResponse.json({ available: false });
  }
}
