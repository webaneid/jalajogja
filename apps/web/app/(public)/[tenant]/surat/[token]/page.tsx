// Baca surat lewat tautan disposisi / kiriman — tanpa login.
import { eq } from "drizzle-orm";
import { isUnlocked, loadLetterLink } from "@/lib/letter-link.server";
import { letterBodyHtml } from "@/lib/letter-preview.server";
import { scanList } from "@/lib/letter-scan";
import { DoneForm, UnlockForm } from "./link-client";

export const metadata = { robots: { index: false, follow: false }, referrer: "no-referrer" as const };

function Card({ org, children }: { org?: string; children: React.ReactNode }) {
  return (
    <div className="min-h-[60vh] flex justify-center px-4 py-10">
      <div className="w-full max-w-xl space-y-4">
        {org && <p className="text-center text-xs text-muted-foreground">{org}</p>}
        <div className="rounded-xl border border-border bg-background p-6 space-y-4">{children}</div>
      </div>
    </div>
  );
}

export default async function LetterLinkPage({ params }: { params: Promise<{ tenant: string; token: string }> }) {
  const { tenant: slug, token } = await params;
  const link = await loadLetterLink(slug, token);
  if (!link) return <Card><p className="text-center text-sm">Tautan tidak berlaku atau sudah kedaluwarsa.</p></Card>;

  if (!(await isUnlocked(link))) {
    return (
      <Card org={link.orgName}>
        <p className="text-sm font-semibold">Surat untuk {link.recipientName}</p>
        <UnlockForm slug={slug} token={token} />
      </Card>
    );
  }

  const { db, schema } = link.tenant;
  const [letter] = await db.select().from(schema.letters).where(eq(schema.letters.id, link.row.letterId)).limit(1);
  if (!letter) return <Card><p className="text-center text-sm">Surat sudah tidak ada.</p></Card>;

  const html = await letterBodyHtml(slug, link.orgName, letter);
  const scans = scanList(letter.attachmentUrls, letter.id);
  const rows = [
    ["Nomor", letter.letterNumber], ["Tanggal", letter.letterDate], ["Dari", letter.sender],
    ["Kepada", letter.recipient], ["Instruksi", link.row.instruction], ["Batas waktu", link.row.dueDate],
  ].filter(([, v]) => v);

  return (
    <Card org={link.orgName}>
      <div>
        <p className="text-xs text-muted-foreground">
          {link.row.kind === "bagikan" ? "Dibagikan kepada Anda" : `${link.row.kind === "tindak_lanjut" ? "Mohon ditindaklanjuti" : "Pemberitahuan"} · ${link.recipientName}`}
        </p>
        <h1 className="text-lg font-semibold">{letter.subject}</h1>
      </div>
      <dl className="rounded-lg border border-border divide-y divide-border text-sm">
        {rows.map(([k, v]) => (
          <div key={k} className="grid grid-cols-[110px_1fr] px-3 py-2">
            <dt className="text-muted-foreground">{k}</dt><dd className="whitespace-pre-line">{v}</dd>
          </div>
        ))}
      </dl>
      {html && (
        <div className="prose prose-sm max-w-none max-h-[60vh] overflow-auto rounded-lg border border-border px-3 py-3 [&_p]:my-2"
          dangerouslySetInnerHTML={{ __html: html }} />
      )}
      {scans.length > 0 && (
        <ul className="space-y-1 text-sm">
          {scans.map((s, i) => (
            <li key={s.key}>
              <a className="text-primary underline underline-offset-2" href={`/${slug}/surat/${token}/berkas?i=${i}`} target="_blank" rel="noopener noreferrer">
                Buka berkas: {s.name}
              </a>
            </li>
          ))}
        </ul>
      )}
      {link.row.kind === "tindak_lanjut" && (link.row.doneAt
        ? <p className="text-sm text-green-700">Sudah ditandai selesai.{link.row.doneNote ? ` Catatan: ${link.row.doneNote}` : ""}</p>
        : <DoneForm slug={slug} token={token} />)}
    </Card>
  );
}
