"use client";

// Satu tautan baca surat untuk diteruskan: siapa pun pemegangnya bisa membaca.
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { shareLetterAction, unshareLetterAction } from "@/app/(dashboard)/app/[tenant]/letters/send-actions";

const btn = "rounded-md border border-border px-3 py-1.5 text-sm hover:bg-muted/40 disabled:opacity-60";

export function SharePanel({ slug, letterId, url, expires }: { slug: string; letterId: string; url: string | null; expires: string | null }) {
  const router = useRouter();
  const [message, setMessage] = useState("");
  const [pending, start] = useTransition();

  async function copy(link: string) {
    await navigator.clipboard.writeText(link).then(() => setMessage("Tautan disalin."), () => setMessage("Salin manual dari kotak di atas."));
  }

  async function share(link: string) {
    if (navigator.share) await navigator.share({ url: link }).catch(() => {});
    else await copy(link);
  }

  return (
    <section className="space-y-2">
      <h2 className="text-sm font-medium">Bagikan</h2>
      <p className="text-xs text-muted-foreground">Siapa pun yang memegang tautan ini bisa membaca surat, tanpa login. Berlaku 30 hari dan bisa dicabut.</p>
      {url ? (
        <>
          <input readOnly value={url} onFocus={(e) => e.target.select()}
            className="w-full rounded-md border border-input bg-muted/20 px-3 py-2 text-xs" aria-label="Tautan surat" />
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" className={btn} onClick={() => share(url)}>Bagikan</button>
            <button type="button" className={btn} onClick={() => copy(url)}>Salin tautan</button>
            <button type="button" className={btn} disabled={pending} onClick={() => confirm("Cabut tautan? Yang sudah dibagikan tidak bisa dibuka lagi.")
              && start(async () => { await unshareLetterAction(slug, letterId); setMessage("Tautan dicabut."); router.refresh(); })}>Cabut</button>
            {expires && <span className="text-xs text-muted-foreground">sampai {new Date(expires).toLocaleDateString("id-ID", { dateStyle: "medium", timeZone: "Asia/Jakarta" })}</span>}
          </div>
        </>
      ) : (
        <button type="button" className={btn} disabled={pending} onClick={() => start(async () => {
          const r = await shareLetterAction(slug, letterId);
          if (!r.success) setMessage(r.error);
          router.refresh();
        })}>{pending ? "Membuat…" : "Buat tautan bagikan"}</button>
      )}
      {message && <p className="text-xs text-muted-foreground">{message}</p>}
    </section>
  );
}
