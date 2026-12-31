"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { PublicButton } from "@/components/website/public/ui/public-button";
import { signReportAction } from "../actions";

const W = 600, H = 240;

/** Coretan tanda tangan (boleh dikosongkan) + tombol tanda tangan. */
export function SignPanel({ slug, token, version }: { slug: string; token: string; version: string }) {
  const router = useRouter();
  const canvas = useRef<HTMLCanvasElement>(null);
  const drawing = useRef(false);
  const [drawn, setDrawn] = useState(false);
  const [error, setError] = useState("");
  const [pending, start] = useTransition();

  const point = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    return [(e.clientX - box.left) * (W / box.width), (e.clientY - box.top) * (H / box.height)] as const;
  };
  const down = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const ctx = e.currentTarget.getContext("2d")!;
    e.currentTarget.setPointerCapture(e.pointerId);
    drawing.current = true;
    ctx.lineWidth = 4; ctx.lineCap = "round"; ctx.lineJoin = "round"; ctx.strokeStyle = "#111827";
    const [x, y] = point(e);
    ctx.beginPath(); ctx.moveTo(x, y);
  };
  const move = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawing.current) return;
    const ctx = e.currentTarget.getContext("2d")!;
    const [x, y] = point(e);
    ctx.lineTo(x, y); ctx.stroke();
    setDrawn(true);
  };
  const up = () => { drawing.current = false; };
  const clear = () => { canvas.current?.getContext("2d")!.clearRect(0, 0, W, H); setDrawn(false); };

  return (
    <div className="space-y-3">
      <div className="space-y-1">
        <div className="flex items-center justify-between">
          <p className="text-sm font-medium">Coretan tanda tangan <span className="font-normal text-muted-foreground">(boleh dilewati)</span></p>
          {drawn && <button type="button" className="text-xs text-muted-foreground underline" onClick={clear}>Hapus coretan</button>}
        </div>
        <canvas ref={canvas} width={W} height={H} aria-label="Kanvas coretan tanda tangan"
          onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}
          className="w-full max-w-xl touch-none rounded-lg border border-dashed border-border bg-white" />
        <p className="text-xs text-muted-foreground">Di dokumen hanya QR yang dicetak. Coretan tampil di halaman yang terbuka saat QR dipindai.</p>
      </div>
      <PublicButton variant="primary" size="lg" icon="check" className="btn-full" disabled={pending}
        onClick={() => start(async () => {
          setError("");
          const res = await signReportAction(slug, token, version, drawn ? canvas.current!.toDataURL("image/png") : null);
          if (res.success) router.refresh(); else setError(res.error);
        })}>
        {pending ? "Memproses..." : "Tanda Tangani Laporan"}
      </PublicButton>
      {error && <p className="text-sm text-destructive">{error}</p>}
    </div>
  );
}
