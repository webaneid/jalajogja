// Bagian bersama halaman detail surat: disposisi/kirim + riwayat. Server component.
import { asc, desc, eq, inArray } from "drizzle-orm";
import { createTenantDb, db, members } from "@jalajogja/db";
import type { TenantAccessResult } from "@/lib/tenant";
import { canEdit } from "@/lib/permissions";
import { waAppUrl } from "@/lib/wa-notify";
import { DispositionPanel } from "./disposition-panel";

export async function LetterExtras({ slug, letterId, access, incoming }: {
  slug: string; letterId: string; access: TenantAccessResult; incoming: boolean;
}) {
  const { db: tdb, schema } = createTenantDb(slug);
  const [rows, events] = await Promise.all([
    tdb.select().from(schema.letterDispositions).where(eq(schema.letterDispositions.letterId, letterId))
      .orderBy(asc(schema.letterDispositions.createdAt)),
    tdb.select().from(schema.letterEvents).where(eq(schema.letterEvents.letterId, letterId))
      .orderBy(desc(schema.letterEvents.createdAt)).limit(30),
  ]);
  const names = new Map(rows.length
    ? (await db.select({ id: members.id, name: members.name }).from(members).where(inArray(members.id, rows.map((r) => r.memberId))))
      .map((m) => [m.id, m.name])
    : []);
  const canManage = canEdit(access.tenantUser, "surat");
  const base = canManage ? await waAppUrl(slug, "/surat/") : "";

  return (
    <>
      <DispositionPanel
        slug={slug} letterId={letterId} canManage={canManage} incoming={incoming}
        rows={rows.map((r) => ({
          id: r.id, name: names.get(r.memberId) ?? "—", kind: r.kind, instruction: r.instruction, dueDate: r.dueDate,
          channel: r.channel, notified: !!r.notifiedAt, done: !!r.doneAt, doneNote: r.doneNote,
          // Tautan hanya untuk yang berhak membagikannya
          url: canManage ? base + r.token : null,
          isMine: r.memberId === access.tenantUser.memberId,
        }))}
      />
      {events.length > 0 && (
        <section className="space-y-2">
          <h2 className="text-sm font-medium">Riwayat</h2>
          <ul className="space-y-1 text-xs text-muted-foreground">
            {events.map((e) => (
              <li key={e.id}>
                {e.createdAt.toLocaleString("id-ID", { timeZone: "Asia/Jakarta", dateStyle: "medium", timeStyle: "short" })}
                {" · "}{e.actorName} · {e.action}{e.detail ? ` — ${e.detail}` : ""}
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}
