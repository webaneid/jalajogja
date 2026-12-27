// Penerima membaca surat lalu tanda tangan — tanpa login.
import { inArray, eq, and, isNotNull } from "drizzle-orm";
import { db, members } from "@jalajogja/db";
import { loadConsentLink } from "@/lib/letter-consent.server";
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
  const { tenant, letter, row, orgName, sourceId } = link;
  const { db: tdb, schema } = tenant;

  const sigs = await tdb.select({ officerId: schema.letterSignatures.officerId, hash: schema.letterSignatures.verificationHash })
    .from(schema.letterSignatures)
    .where(and(eq(schema.letterSignatures.letterId, sourceId), isNotNull(schema.letterSignatures.signedAt)));
  const officers = sigs.length ? await tdb.select({ id: schema.officers.id, memberId: schema.officers.memberId, position: schema.officers.position })
    .from(schema.officers).where(inArray(schema.officers.id, sigs.map((s) => s.officerId))) : [];
  const names = officers.length ? await db.select({ id: members.id, name: members.name }).from(members)
    .where(inArray(members.id, officers.map((o) => o.memberId))) : [];

  return (
    <Card org={orgName}>
      <div>
        <p className="text-xs text-muted-foreground">{letter.letterNumber} · untuk {letter.recipient}</p>
        <h1 className="text-lg font-semibold">{letter.subject}</h1>
      </div>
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
        {row.answeredAt ? (
          <p className="rounded-md border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-800">
            Terima kasih. Anda sudah menjawab <strong>{row.answer === "yes" ? "BERSEDIA" : "TIDAK BERSEDIA"}</strong>.{" "}
            <a className="underline" href={`/${slug}/verify/${row.verificationHash}`}>Lihat bukti</a>
          </p>
        ) : link.signed ? (
          <ConsentForm slug={slug} token={token} />
        ) : (
          <p className="text-sm text-amber-700">Surat ini belum ditandatangani pengurus, jadi belum bisa dijawab.</p>
        )}
      </div>
    </Card>
  );
}
