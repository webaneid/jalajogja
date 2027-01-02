// Bagian "Kirim ke Organisasi" di halaman detail surat keluar. Server component.
import type { TenantAccessResult } from "@/lib/tenant";
import { canEdit } from "@/lib/permissions";
import { listDeliveries, listSendTargets } from "@/lib/letter-send.server";
import { SendPanel } from "./send-panel";

export async function SendSection({ slug, letter, access }: {
  slug: string; letter: { id: string; isBulk: boolean; recipient: string; interTenantTo: string | null }; access: TenantAccessResult;
}) {
  if (letter.isBulk) return null;
  const canSend = canEdit(access.tenantUser, "surat");
  const [targets, deliveries] = await Promise.all([
    canSend ? listSendTargets(slug) : [],
    listDeliveries(slug, letter.id, letter.interTenantTo),
  ]);
  // Kepada = nama organisasi → sudah terpilih, tinggal klik Kirim
  const name = letter.recipient.trim().toLowerCase();
  const suggested = targets.filter((t) => t.label.trim().toLowerCase() === name && !deliveries.some((d) => d.name === t.label))
    .map((t) => t.value);
  return <SendPanel suggested={suggested} slug={slug} letterId={letter.id} targets={targets} deliveries={deliveries} canSend={canSend} />;
}
