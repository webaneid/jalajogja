// Surat permohonan kesediaan + form yang dijawab penerima — tanpa login.
import { inArray, eq, and, isNotNull } from "drizzle-orm";
import { db, members } from "@jalajogja/db";
import { loadConsentLink, textHash } from "@/lib/letter-consent.server";
import { letterBodyHtml } from "@/lib/letter-preview.server";
import { signatureSourceId } from "@/lib/letter-content.server";
import { ConsentForm } from "./consent-client";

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

export default async function ConsentPage({ params }: { params: Promise<{ tenant: string; token: string }> }) {
  const { tenant: slug, token } = await params;
  const link = await loadConsentLink(slug, token);
  if (!link) return <Card><p className="text-center text-sm">Tautan tidak berlaku atau sudah kedaluwarsa.</p></Card>;
  const { tenant, letter, form, row, orgName } = link;
  const { db: tdb, schema } = tenant;

  const sourceId = await signatureSourceId(tdb, schema, letter.id);
  const sigs = await tdb.select({ officerId: schema.letterSignatures.officerId, hash: schema.letterSignatures.verificationHash })
    .from(schema.letterSignatures)
    .where(and(eq(schema.letterSignatures.letterId, sourceId), isNotNull(schema.letterSignatures.signedAt)));
  const officers = sigs.length ? await tdb.select({ id: schema.officers.id, memberId: schema.officers.memberId, position: schema.officers.position })
    .from(schema.officers).where(inArray(schema.officers.id, sigs.map((s) => s.officerId))) : [];
  const names = officers.length ? await db.select({ id: members.id, name: members.name }).from(members)
    .where(inArray(members.id, officers.map((o) => o.memberId))) : [];

  const html = await letterBodyHtml(slug, orgName, letter);
  const text = row.statement ?? form;

  return (
    <Card org={orgName}>
      <div>
        <p className="text-xs text-muted-foreground">{letter.letterNumber} · untuk {letter.recipient}</p>
        <h1 className="text-lg font-semibold">{letter.subject}</h1>
      </div>
      {html && (
        <div className="prose prose-sm max-w-none max-h-[50vh] overflow-auto rounded-lg border border-border px-3 py-3 [&_p]:my-2"
          dangerouslySetInnerHTML={{ __html: html }} />
      )}
      {sigs.length > 0 && (
        <ul className="space-y-1 text-sm">
          {sigs.map((s) => {
            const o = officers.find((x) => x.id === s.officerId);
            return (
              <li key={s.officerId}>
                Ditandatangani {names.find((n) => n.id === o?.memberId)?.name} ({o?.position}){" "}
                <a className="text-primary underline underline-offset-2" href={`/${slug}/verify/${s.hash}?s=${letter.id}`} target="_blank" rel="noopener noreferrer">verifikasi</a>
              </li>
            );
          })}
        </ul>
      )}
      <div className="border-t border-border pt-4 space-y-3">
        <p className="text-sm font-semibold text-center">{text.title}</p>
        <p className="text-sm whitespace-pre-line">{text.statement}</p>
        {text.closing && <p className="text-sm whitespace-pre-line">{text.closing}</p>}
        {row.answeredAt ? (
          <p className="rounded-md border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-800">
            Terima kasih. Anda sudah menjawab <strong>{row.answer === "yes" ? "BERSEDIA" : "TIDAK BERSEDIA"}</strong>.{" "}
            <a className="underline" href={`/${slug}/verify/${row.verificationHash}`}>Lihat bukti</a>
          </p>
        ) : link.signed ? (
          <ConsentForm slug={slug} token={token} seen={textHash(form)} />
        ) : (
          <p className="text-sm text-amber-700">Surat ini belum ditandatangani pengurus, jadi belum bisa dijawab.</p>
        )}
      </div>
    </Card>
  );
}
