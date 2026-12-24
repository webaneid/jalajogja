"use client";

// Kunci edit data anggota di sisi layar (docs/arsitektur-anggota-upgrade.md § 9).
import * as React from "react";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";

// Satu token per tab: simpan sebelumnya dari tab ini tidak dianggap "diubah pihak lain"
let tabToken = "";
export function getEditToken(): string {
  if (!tabToken) tabToken = crypto.randomUUID();
  return tabToken;
}

type Target = { slug?: string; memberId?: string };   // kosong = anggota mengedit dirinya sendiri
type State = { status: "loading" | "held" } | { status: "locked"; holder: string } | { status: "stale" | "taken" | "error" };

const IDLE_MS = 15 * 60_000;
const BEAT_MS = 30_000;

async function call(body: Record<string, unknown>) {
  const res = await fetch("/api/member-lock", {
    method: "POST", keepalive: true,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ token: getEditToken(), ...body }),
  });
  if (!res.ok) throw new Error(String(res.status));
  return res.json() as Promise<{ ok: boolean; reason?: "locked" | "stale" | "taken"; holder?: string; version?: number }>;
}

export function releaseEditLock(target: Target = {}) {
  void call({ ...target, release: true }).catch(() => {});
}

/** Untuk aksi sekali jalan (mis. hapus entri): ambil kunci dan kembalikan pesan bila ditolak. */
export async function takeEditLock(baseVersion: number, target: Target = {}): Promise<string | null> {
  try {
    const r = await call({ ...target, baseVersion });
    if (r.ok) return null;
    return r.reason === "locked"
      ? `Data ini sedang diedit oleh ${r.holder}. Coba lagi setelah selesai.`
      : "Data sudah diubah pihak lain. Muat ulang halaman.";
  } catch {
    return "Gagal memeriksa kunci edit. Periksa koneksi lalu coba lagi.";
  }
}

/**
 * Bungkus form edit: isi baru tampil setelah kunci didapat.
 * Bila kunci hilang di tengah jalan, popup muncul tanpa membuang ketikan.
 */
export function EditLockGate({ slug, memberId, baseVersion, onClose, children }: Target & {
  baseVersion: number; onClose?: () => void; children: React.ReactNode;
}) {
  const [state, setState] = React.useState<State>({ status: "loading" });
  const [everHeld, setEverHeld] = React.useState(false);
  const [dismissed, setDismissed] = React.useState(false);
  const lastActivity = React.useRef(Date.now());
  const version = React.useRef(baseVersion);
  React.useEffect(() => { version.current = baseVersion; }, [baseVersion]);

  const alive = React.useRef(true);
  const failures = React.useRef(0);

  const take = React.useCallback(async (beat = false) => {
    try {
      const r = await call({ slug, memberId, beat, baseVersion: version.current });
      failures.current = 0;
      // Jawaban yang tiba setelah form ditutup tidak boleh meninggalkan kunci menggantung
      if (!alive.current) { if (r.ok) releaseEditLock({ slug, memberId }); return; }
      if (r.ok) { setState({ status: "held" }); setEverHeld(true); setDismissed(false); }
      else setState(r.reason === "locked" ? { status: "locked", holder: r.holder ?? "pengguna lain" } : { status: r.reason ?? "stale" });
    } catch {
      // Satu detak gagal (jaringan sesaat) belum perlu mengganggu
      if (++failures.current > 1 || !beat) setState({ status: "error" });
    }
  }, [slug, memberId]);

  React.useEffect(() => {
    alive.current = true;
    void take();
    const active = () => { lastActivity.current = Date.now(); };
    const leave = () => releaseEditLock({ slug, memberId });
    window.addEventListener("pointerdown", active);
    window.addEventListener("keydown", active);
    window.addEventListener("pagehide", leave);
    // Diam lebih dari 15 menit → berhenti memperpanjang, kunci lepas sendiri
    const beat = setInterval(() => { if (Date.now() - lastActivity.current < IDLE_MS) void take(true); }, BEAT_MS);
    return () => {
      alive.current = false;
      clearInterval(beat);
      window.removeEventListener("pointerdown", active);
      window.removeEventListener("keydown", active);
      window.removeEventListener("pagehide", leave);
      leave();
    };
  }, [take, slug, memberId]);

  const blocked = state.status === "locked" || state.status === "stale" || state.status === "taken" || state.status === "error";
  const close = () => { setDismissed(true); if (!everHeld) onClose?.(); };

  return (
    <>
      {everHeld ? children : (
        <div className="py-8 text-center text-sm text-muted-foreground">
          {blocked
            ? <Button type="button" variant="outline" onClick={() => { setDismissed(false); void take(); }}>Data belum bisa diedit — coba lagi</Button>
            : "Memeriksa apakah data sedang diedit…"}
        </div>
      )}
      <Dialog open={blocked && !dismissed} onOpenChange={(open) => { if (!open) close(); }}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>{state.status === "stale" ? "Data sudah berubah" : "Data belum bisa diedit"}</DialogTitle>
            <DialogDescription>
              {state.status === "locked" && `Data ini sedang diedit oleh ${state.holder}. Anda tidak bisa mengedit sampai selesai.`}
              {state.status === "stale" && "Data ini baru saja diubah pihak lain. Muat ulang halaman untuk melihat data terbaru."}
              {state.status === "taken" && "Data ini dibuka di tab atau perangkat lain."}
              {state.status === "error" && "Gagal memeriksa kunci edit. Periksa koneksi lalu coba lagi."}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={close}>Tutup</Button>
            {state.status === "stale"
              ? <Button type="button" onClick={() => window.location.reload()}>Muat ulang</Button>
              : <Button type="button" onClick={() => { void take(); }}>{state.status === "taken" ? "Edit di sini" : "Coba lagi"}</Button>}
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
