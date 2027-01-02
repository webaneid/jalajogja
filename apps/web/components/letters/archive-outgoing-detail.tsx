// Detail surat keluar unggahan: keterangan + dokumen, bisa dikirim ke organisasi. Tanpa PDF, tanda tangan, atau kirim massal.
import Link from "next/link";
import { eq } from "drizzle-orm";
import { ChevronLeft, Pencil } from "lucide-react";
import { createTenantDb } from "@jalajogja/db";
import type { TenantAccessResult } from "@/lib/tenant";
import { canEdit, getPermission } from "@/lib/permissions";
import { scanList } from "@/lib/letter-scan";
import { ScanPanel } from "@/components/letters/scan-panel";
import { LetterExtras } from "@/components/letters/letter-extras";
import { SendSection } from "@/components/letters/send-section";

type Letter = ReturnType<typeof createTenantDb>["schema"]["letters"]["$inferSelect"];

export async function ArchiveOutgoingDetail({ slug, letter, access }: { slug: string; letter: Letter; access: TenantAccessResult }) {
  const { db, schema } = createTenantDb(slug);
  const [type] = letter.typeId
    ? await db.select({ name: schema.letterTypes.name }).from(schema.letterTypes).where(eq(schema.letterTypes.id, letter.typeId)).limit(1)
    : [];
  const mayWrite = canEdit(access.tenantUser, "surat")
    || (getPermission(access.tenantUser, "surat") === "own" && letter.createdBy === access.tenantUser.id);
  const rows = [["Tanggal", letter.letterDate], ["Kepada", letter.recipient], ["Pengirim", letter.sender], ["Jenis", type?.name ?? ""]];

  return (
    <div className="p-6 space-y-6 max-w-3xl">
      <div className="flex items-center justify-between">
        <Link href={`/app/${slug}/letters/keluar`} className="flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
          <ChevronLeft className="h-4 w-4" /> Surat Keluar
        </Link>
        {mayWrite && (
          <Link href={`/app/${slug}/letters/keluar/${letter.id}/edit`}
            className="inline-flex items-center gap-1.5 rounded-md border border-border px-3 py-1.5 text-sm hover:bg-muted/40">
            <Pencil className="h-3.5 w-3.5" /> Edit
          </Link>
        )}
      </div>
      <div className="space-y-1">
        <div className="flex items-start gap-3">
          <h1 className="text-xl font-semibold flex-1">{letter.subject || "Tanpa Perihal"}</h1>
          <span className="shrink-0 rounded-full border border-border px-3 py-1 text-xs font-medium">Unggahan</span>
        </div>
        {letter.letterNumber && <p className="text-sm font-mono text-muted-foreground">{letter.letterNumber}</p>}
      </div>
      <div className="rounded-lg border border-border divide-y divide-border text-sm">
        {rows.filter(([, v]) => v).map(([k, v]) => (
          <div key={k} className="grid grid-cols-[120px_1fr] px-4 py-2.5">
            <span className="text-muted-foreground">{k}</span><span>{v}</span>
          </div>
        ))}
      </div>
      {letter.body && (
        <div>
          <h2 className="text-sm font-medium mb-2">Isi / Ringkasan</h2>
          <p className="whitespace-pre-wrap rounded-lg border border-border bg-muted/10 px-6 py-5 text-sm leading-relaxed">{letter.body}</p>
        </div>
      )}
      <ScanPanel slug={slug} letterId={letter.id} title="Dokumen Surat" scans={scanList(letter.attachmentUrls, letter.id)} canWrite={mayWrite} />
      <SendSection slug={slug} letter={letter} access={access} />
      <LetterExtras slug={slug} letterId={letter.id} access={access} incoming={false} />
    </div>
  );
}
