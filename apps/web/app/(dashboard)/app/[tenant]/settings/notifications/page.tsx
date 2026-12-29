import { redirect } from "next/navigation";
import { currentOfficer } from "@/lib/officer-term.server";
import { getTenantAccess } from "@/lib/tenant";
import { createTenantDb, getSettings } from "@jalajogja/db";
import { NotificationsSettingsForm } from "@/components/settings/notifications-settings-form";
import { WhatsAppSetupClient } from "@/components/settings/whatsapp-setup-client";
import type { WaNotifConfig } from "@/lib/whatsapp";
import { PjSettingsForm } from "@/components/settings/pj-settings-form";
import { canManageUsers } from "@/lib/permissions";
import { PJ_CONFIG_KEY, type OfficerNotificationConfig } from "@/lib/pj-config";
import { PJ_DIGEST_TEMPLATE_SETTING_KEY, type PjDigestTemplateKey } from "@/lib/pj-digest-templates";
import { db, members } from "@jalajogja/db";
import { and, eq, inArray } from "drizzle-orm";
import {
  CHANNEL_MODE_KEY, EMAIL_NOTIF_KEY, EMAIL_EVENT_GROUPS, parseChannelMode, type EmailEventKey,
} from "@/lib/email-notify";

export default async function NotificationsSettingsPage({
  params,
}: {
  params: Promise<{ tenant: string }>;
}) {
  const { tenant: slug } = await params;

  const access = await getTenantAccess(slug);
  if (!access) redirect("/dashboard-redirect");

  const tenantDb = createTenantDb(slug);
  const settings = await getSettings(tenantDb, "notif");

  const channelMode = parseChannelMode(settings[CHANNEL_MODE_KEY]);
  const savedToggles = (settings[EMAIL_NOTIF_KEY] as Record<string, boolean> | undefined) ?? {};
  const emailToggles = Object.fromEntries(
    EMAIL_EVENT_GROUPS.flatMap((g) => g.items).map((it) => [it.key, typeof savedToggles[it.key] === "boolean" ? savedToggles[it.key] : it.defaultOn]),
  ) as Record<EmailEventKey, boolean>;
  const waConfig    = (settings["whatsapp_config"] as WaNotifConfig | undefined) ?? null;
  const waTemplates = (settings["wa_message_templates"] as Record<string, string> | undefined) ?? {};

  // Penanggung Jawab (PJ) per modul — hanya yang boleh mengelola pengguna.
  const canEditPj = canManageUsers(access.tenantUser);
  let pjOfficers: { value: string; label: string }[] = [];
  let pjDivisions: { value: string; label: string }[] = [];
  if (canEditPj) {
    const { db: tdb, schema } = tenantDb;
    const [officerRows, divisionRows] = await Promise.all([
      tdb.select().from(schema.officers).where(currentOfficer(createTenantDb(slug))),
      tdb.select().from(schema.divisions).where(and(eq(schema.divisions.isActive, true), inArray(schema.divisions.termId,
        tdb.select({ id: schema.officerTerms.id }).from(schema.officerTerms).where(eq(schema.officerTerms.status, "active"))))),
    ]);
    const memberRows = officerRows.length === 0 ? [] : await db
      .select({ id: members.id, name: members.name })
      .from(members)
      .where(inArray(members.id, officerRows.map((o) => o.memberId)));
    const nameById = new Map(memberRows.map((m) => [m.id, m.name]));
    const divName  = new Map(divisionRows.map((d) => [d.id, d.name]));
    pjOfficers = officerRows.map((o) => ({
      value: o.id,
      label: `${nameById.get(o.memberId) ?? "—"} — ${o.position}${o.divisionId && divName.get(o.divisionId) ? ` (${divName.get(o.divisionId)})` : ""}`,
    }));
    pjDivisions = divisionRows.map((d) => ({ value: d.id, label: d.name }));
  }
  const pjConfig = (settings[PJ_CONFIG_KEY] as OfficerNotificationConfig | undefined) ?? {};
  const pjTemplates = (settings[PJ_DIGEST_TEMPLATE_SETTING_KEY] as Partial<Record<PjDigestTemplateKey, string>> | undefined) ?? {};

  return (
    <div className="space-y-8">
      <div>
        <h2 className="text-lg font-semibold">Notifikasi</h2>
        <p className="text-sm text-muted-foreground">
          Atur kapan sistem mengirim notifikasi ke admin atau anggota.
        </p>
      </div>

      {/* Kanal pelanggan: Email × WhatsApp */}
      <section className="space-y-3">
        <div className="border-b pb-1.5">
          <h3 className="text-sm font-semibold">Notifikasi ke Pelanggan &amp; Anggota</h3>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Pilih lewat apa notifikasi (tagihan, pembayaran, pesanan, event, donasi) dikirim.
          </p>
        </div>
        <NotificationsSettingsForm slug={slug} defaultMode={channelMode} defaultToggles={emailToggles} />
      </section>

      {/* Penanggung Jawab */}
      {canEditPj && (
        <section className="space-y-3">
          <div className="border-b pb-1.5">
            <h3 className="text-sm font-semibold">Penanggung Jawab (PJ) Modul</h3>
            <p className="mt-0.5 text-xs text-muted-foreground">
              Pengurus yang menerima ringkasan otomatis lewat WhatsApp (atau email bila WhatsApp tidak aktif).
              Bendahara juga mendapat tautan untuk memverifikasi pembayaran tanpa login.
            </p>
          </div>
          <PjSettingsForm slug={slug} officers={pjOfficers} divisions={pjDivisions} defaultConfig={pjConfig} customTemplates={pjTemplates} />
        </section>
      )}

      {/* WhatsApp Gateway */}
      <section className="space-y-3">
        <div className="border-b pb-1.5">
          <h3 className="text-sm font-semibold">WhatsApp Gateway</h3>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Satu-satunya sakelar untuk notifikasi WhatsApp — status di kartu di bawah ini
            (Belum Diaktifkan / Diaktifkan — Belum Tersambung / Terhubung) menentukan apakah
            pesan benar-benar terkirim. Toggle per-notifikasi di bawah hanya aktif setelah
            status &quot;Terhubung&quot;.
          </p>
        </div>
        <WhatsAppSetupClient slug={slug} config={waConfig} templates={waTemplates} />
      </section>
    </div>
  );
}
