"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { createConsentLinksAction, resetConsentLinkAction, sendConsentWaAction } from "./actions";

export type ConsentRow = { id: string; name: string; number: string; answer: "yes" | "no" | null; path: string | null; wa: string; via: string };

export function ConsentAdmin({ slug, letterId, rows }: { slug: string; letterId: string; rows: ConsentRow[] }) {
  const router = useRouter();
  const [message, setMessage] = useState("");
  const [busy, start] = useTransition();

  const run = (fn: () => Promise<{ success: true } | { success: false; error: string }>, done: string) =>
    start(async () => {
      const r = await fn();
      setMessage(r.success ? done : r.error);
      if (r.success) router.refresh();
    });

  async function copy(path: string) {
    await navigator.clipboard.writeText(window.location.origin + path);
    setMessage("Tautan disalin.");
  }
  function whatsapp(row: ConsentRow) {
    const body = `Assalamualaikum ${row.name}, mohon membaca surat dan menandatanganinya di tautan ini: ${window.location.origin}${row.path}`;
    window.open(`https://wa.me/${row.wa}?text=${encodeURIComponent(body)}`, "_blank", "noopener,noreferrer");
  }

  const count = (a: ConsentRow["answer"]) => rows.filter((r) => r.answer === a).length;

  return (
    <>
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-sm">{rows.length} penerima · {count("yes")} bersedia · {count("no")} tidak · {count(null)} belum menjawab</p>
          <Button size="sm" variant="outline" disabled={busy}
            onClick={() => run(() => createConsentLinksAction(slug, letterId), "Tautan siap dibagikan.")}>Buat tautan</Button>
        </div>
        {message && <p className="text-sm text-muted-foreground">{message}</p>}
        <ul className="divide-y divide-border rounded-lg border border-border text-sm">
          {rows.map((r) => (
            <li key={r.id} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2">
              <div>
                <p className="font-medium">{r.name}</p>
                <p className="text-xs text-muted-foreground">{r.number}{r.via ? ` · diverifikasi: ${r.via}` : ""}</p>
              </div>
              <div className="flex items-center gap-2">
                <span className={r.answer === "yes" ? "text-green-700" : r.answer === "no" ? "text-destructive" : "text-muted-foreground"}>
                  {r.answer === "yes" ? "Bersedia" : r.answer === "no" ? "Tidak bersedia" : "Belum menjawab"}
                </span>
                {r.path && <Button size="sm" variant="outline" onClick={() => copy(r.path!)}>Salin tautan</Button>}
                {r.path && !r.answer && (
                  <Button size="sm" variant="ghost" disabled={busy}
                    onClick={() => run(() => resetConsentLinkAction(slug, letterId, r.id), "Tautan diganti. Tautan lama tidak berlaku.")}>Ganti tautan</Button>
                )}
                {r.path && r.wa && !r.answer && <Button size="sm" variant="outline" onClick={() => whatsapp(r)}>WA saya</Button>}
                {r.path && r.wa && !r.answer && (
                  <Button size="sm" variant="outline" disabled={busy}
                    onClick={() => run(() => sendConsentWaAction(slug, letterId, r.id), `Terkirim ke ${r.name}.`)}>WA organisasi</Button>
                )}
                <a className="text-primary underline text-xs" href={`/app/${slug}/letters/keluar/${r.id}`}>Lihat surat</a>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </>
  );
}
