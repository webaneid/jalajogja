// Bagian "Kirim ke Organisasi" di halaman detail surat keluar. Server component.
import type { TenantAccessResult } from "@/lib/tenant";
import { canEdit } from "@/lib/permissions";
import { listDeliveries, listSendTargets } from "@/lib/letter-send.server";
import { SendPanel } from "./send-panel";

export async function SendSection({ slug, letter, access }: {
  slug: string; letter: { id: string; isBulk: boolean; interTenantTo: string | null }; access: TenantAccessResult;
}) {
  if (letter.isBulk) return null;
  const canSend = canEdit(access.tenantUser, "surat");
  const [targets, deliveries] = await Promise.all([
    canSend ? listSendTargets(slug) : [],
    listDeliveries(slug, letter.id, letter.interTenantTo),
  ]);
  return <SendPanel slug={slug} letterId={letter.id} targets={targets} deliveries={deliveries} canSend={canSend} />;
}
