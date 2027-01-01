import type { LegalSection } from "@/lib/legal";
import { LEGAL_DATE } from "@/lib/legal";
import { getPlatformIdentity } from "@/lib/platform-account.server";

export async function LegalPage({ title, sections }: { title: string; sections: LegalSection[] }) {
  const { email, address } = await getPlatformIdentity();
  return (
    <article className="mx-auto max-w-3xl space-y-8 px-4 py-12">
      <header>
        <h1 className="text-3xl font-bold">{title}</h1>
        <p className="mt-1 text-sm text-muted-foreground">Berlaku sejak {LEGAL_DATE}.</p>
      </header>
      {sections.map((s) => (
        <section key={s.title} className="space-y-2">
          <h2 className="font-semibold">{s.title}</h2>
          {s.body.map((part, i) => Array.isArray(part) ? (
            <ul key={i} className="list-disc space-y-1 pl-5 text-sm leading-relaxed text-muted-foreground">
              {part.map((item) => <li key={item}>{item}</li>)}
            </ul>
          ) : <p key={i} className="text-sm leading-relaxed text-muted-foreground">{part}</p>)}
        </section>
      ))}
      <section className="space-y-1 border-t border-border pt-6 text-sm text-muted-foreground">
        <h2 className="font-semibold text-foreground">Kontak</h2>
        <p>Pengelola Jalakarta (Webane){email ? <>: <a href={`mailto:${email}`} className="underline">{email}</a></> : ""}</p>
        {address && <p className="whitespace-pre-line">{address}</p>}
      </section>
    </article>
  );
}
