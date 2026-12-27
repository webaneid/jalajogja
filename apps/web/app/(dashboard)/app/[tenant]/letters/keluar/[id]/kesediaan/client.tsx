"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import type { ConsentText } from "@/lib/letter-consent";
import { createConsentLinksAction, resetConsentLinkAction, saveConsentFormAction, sendConsentWaAction } from "./actions";

export type ConsentRow = { id: string; name: string; number: string; answer: "yes" | "no" | null; path: string | null; wa: string; via: string };

const field = "w-full rounded-md border border-border bg-background px-3 py-2 text-sm";

export function ConsentAdmin({ slug, letterId, saved, initial, rows }: {
  slug: string; letterId: string; saved: boolean; initial: ConsentText; rows: ConsentRow[];
}) {
  const router = useRouter();
  const [text, setText] = useState(initial);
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
    const body = `Assalamualaikum ${row.name}, mohon membaca surat dan mengisi form kesediaan di tautan ini: ${window.location.origin}${row.path}`;
    window.open(`https://wa.me/${row.wa}?text=${encodeURIComponent(body)}`, "_blank", "noopener,noreferrer");
  }

  const count = (a: ConsentRow["answer"]) => rows.filter((r) => r.answer === a).length;

  return (
    <>
      <div className="space-y-3 rounded-lg border border-border p-4">
        <label className="block space-y-1 text-sm"><span>Judul form</span>
          <input className={field} value={text.title} onChange={(e) => setText({ ...text, title: e.target.value })} /></label>
        <label className="block space-y-1 text-sm"><span>Pernyataan</span>
          <textarea className={field} rows={5} value={text.statement} onChange={(e) => setText({ ...text, statement: e.target.value })} /></label>
        <label className="block space-y-1 text-sm"><span>Penutup</span>
          <textarea className={field} rows={2} value={text.closing} onChange={(e) => setText({ ...text, closing: e.target.value })} /></label>
        <p className="text-xs text-muted-foreground">Nama, alumni tahun, nomor HP, dan alamat diisi otomatis dari data penerima.</p>
        <Button size="sm" disabled={busy} onClick={() => run(() => saveConsentFormAction(slug, letterId, text), "Form disimpan.")}>Simpan form</Button>
      </div>

      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-sm">{rows.length} penerima · {count("yes")} bersedia · {count("no")} tidak · {count(null)} belum menjawab</p>
          <Button size="sm" variant="outline" disabled={busy || !saved}
            onClick={() => run(() => createConsentLinksAction(slug, letterId), "Tautan siap dibagikan.")}>Buat tautan</Button>
        </div>
        {message && <p className="text-sm text-muted-foreground">{message}</p>}
        <ul className="divide-y divide-border rounded-lg border border-border text-sm">
          {rows.map((r) => (
            <li key={r.id} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2">
              <div>
                <p className="font-medium">{r.name}</p>
                <p className="text-xs text-muted-foreground">{r.number}{r.via ? ` · kode dikirim ke ${r.via}` : ""}</p>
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
