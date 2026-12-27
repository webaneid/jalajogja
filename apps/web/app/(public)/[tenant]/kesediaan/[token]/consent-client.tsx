"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { checkConsentCodeAction, submitConsentAction } from "./actions";

const input = "w-full rounded-md border border-border bg-background px-3 py-2 text-sm";

export function ConsentForm({ slug, token }: { slug: string; token: string }) {
  const router = useRouter();
  const [code, setCode] = useState("");
  const [data, setData] = useState<{ html: string; seen: string } | null>(null);
  const [answer, setAnswer] = useState<"yes" | "no" | "">("");
  const [error, setError] = useState("");
  const [busy, start] = useTransition();
  const canvas = useRef<HTMLCanvasElement>(null);
  const drawing = useRef(false);
  const [drawn, setDrawn] = useState(false);

  const run = (fn: () => Promise<{ ok: true } | { ok: false; error: string }>) =>
    start(async () => { setError(""); const r = await fn(); if (!r.ok) setError(r.error); });

  function point(e: React.PointerEvent<HTMLCanvasElement>) {
    const c = e.currentTarget, r = c.getBoundingClientRect();
    return [(e.clientX - r.left) * (c.width / r.width), (e.clientY - r.top) * (c.height / r.height)] as const;
  }
  function down(e: React.PointerEvent<HTMLCanvasElement>) {
    e.currentTarget.setPointerCapture(e.pointerId);
    const g = e.currentTarget.getContext("2d")!;
    g.lineWidth = 2.5; g.lineCap = "round"; g.lineJoin = "round"; g.strokeStyle = "#000";
    g.beginPath(); g.moveTo(...point(e)); drawing.current = true;
  }
  function move(e: React.PointerEvent<HTMLCanvasElement>) {
    if (!drawing.current) return;
    const g = e.currentTarget.getContext("2d")!;
    g.lineTo(...point(e)); g.stroke(); setDrawn(true);
  }
  function clear() {
    const c = canvas.current!;
    c.getContext("2d")!.clearRect(0, 0, c.width, c.height);
    setDrawn(false);
  }

  return (
    <div className="space-y-3">
      {!data && (
        <>
          <label className="block text-sm" htmlFor="hp">Masukkan 6 digit terakhir nomor HP Anda</label>
          <input id="hp" className={input} inputMode="numeric" autoComplete="off" maxLength={6} placeholder="6 angka"
            value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))} />
          <button type="button" className="btn btn-primary btn-md btn-full" disabled={busy || code.length !== 6}
            onClick={() => run(async () => {
              const r = await checkConsentCodeAction(slug, token, code);
              if (r.ok) setData(r);
              return r;
            })}>Lanjut</button>
        </>
      )}
      {data && (
        <>
          <div className="prose prose-sm max-w-none max-h-[60vh] overflow-auto rounded-lg border border-border px-3 py-3 [&_p]:my-2"
            dangerouslySetInnerHTML={{ __html: data.html }} />
          <p className="text-xs text-muted-foreground">Bila ada data Anda yang keliru, jangan tanda tangani dulu dan beri tahu pengurus.</p>
          <div className="flex gap-4 text-sm">
            {([["yes", "Bersedia"], ["no", "Tidak bersedia"]] as const).map(([v, label]) => (
              <label key={v} className="flex items-center gap-1.5">
                <input type="radio" name="answer" checked={answer === v} onChange={() => setAnswer(v)} /> {label}
              </label>
            ))}
          </div>
          <div className="space-y-1">
            <p className="text-sm">Tanda tangan {answer === "no" ? "(boleh kosong)" : "*"}</p>
            <canvas ref={canvas} width={600} height={200} onPointerDown={down} onPointerMove={move}
              onPointerUp={() => { drawing.current = false; }} onPointerCancel={() => { drawing.current = false; }}
              className="w-full touch-none rounded-md border border-border bg-white" />
            <button type="button" className="text-xs text-primary underline" onClick={clear}>Hapus coretan</button>
          </div>
          <button type="button" className="btn btn-primary btn-md btn-full"
            disabled={busy || !answer || (answer === "yes" && !drawn)}
            onClick={() => run(async () => {
              const png = drawn ? canvas.current!.toDataURL("image/png") : "";
              const r = await submitConsentAction(slug, token, code, answer as "yes" | "no", png, data.seen);
              if (r.ok) router.refresh();
              return r;
            })}>Kirim jawaban</button>
          <p className="text-xs text-muted-foreground">Jawaban tidak bisa diubah setelah dikirim.</p>
        </>
      )}
      {error && <p className="text-sm text-destructive">{error}</p>}
    </div>
  );
}
