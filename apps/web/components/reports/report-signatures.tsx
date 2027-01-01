"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { CheckCircle2, Clock, Copy, Lock, PenLine } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Combobox } from "@/components/ui/combobox";
import type { ReportSignRole } from "@jalajogja/db";
import { finalizeReportAction, reopenReportAction, reportSignLinkAction, revokeSignaturesAction } from "@/app/(dashboard)/app/[tenant]/laporan/actions";

const LABEL: Record<ReportSignRole, string> = { ketua: "Ketua", sekretaris: "Sekretaris" };
export type ReportSigner = { role: ReportSignRole; name: string; position: string; signedAt: string | null; hasAccount: boolean };

export function ReportSignatures({ slug, id, editable, requestedAt, signers, options, defaults }: {
  slug: string; id: string; editable: boolean;
  requestedAt: string | null;   // tanda tangan sudah diminta
  signers: ReportSigner[];
  options: { value: string; label: string }[];
  defaults: Record<ReportSignRole, string>;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [asking, setAsking] = useState(false);
  const [chosen, setChosen] = useState(defaults);
  const [link, setLink] = useState("");
  const [pending, start] = useTransition();

  const finalize = () => start(async () => {
    const res = await finalizeReportAction(slug, id, chosen);
    if (!res.success) { toast.error(res.error); return; }
    setOpen(false); router.refresh();
  });
  const copy = (role: ReportSignRole) => start(async () => {
    const res = await reportSignLinkAction(slug, id, role);
    if (!res.success) { toast.error(res.error); return; }
    const url = `${window.location.origin}${res.path}`;
    setLink(url);
    try { await navigator.clipboard.writeText(url); toast.success("Tautan disalin."); } catch { /* tautan tetap tampil */ }
  });
  const signed = signers.some((s) => s.signedAt);
  // Sudah ada tanda tangan = cabut (penanda tetap); belum = batalkan permintaan (untuk ganti penanda)
  const undo = () => start(async () => {
    const res = await (signed ? revokeSignaturesAction : reopenReportAction)(slug, id);
    if (!res.success) { toast.error(res.error); return; }
    setAsking(false); setLink(""); router.refresh();
  });

  if (!requestedAt) {
    if (!editable) return null;
    return (
      <section className="space-y-3 rounded-lg border border-border p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-semibold">Tanda Tangan Digital</h2>
            <p className="text-xs text-muted-foreground">Kalau isian sudah selesai, minta tanda tangan Ketua dan Sekretaris.</p>
          </div>
          {!open && <Button type="button" size="sm" onClick={() => setOpen(true)}><PenLine className="mr-1 h-4 w-4" /> Minta Tanda Tangan</Button>}
        </div>
        {open && (options.length === 0 ? (
          <p className="text-sm text-muted-foreground">Belum ada susunan pengurus untuk periode laporan ini. Isi dulu di modul Pengurus.</p>
        ) : (
          <div className="space-y-3 border-t border-border pt-3">
            <div className="grid gap-3 sm:grid-cols-2">
              {(["ketua", "sekretaris"] as const).map((role) => (
                <div key={role} className="space-y-1">
                  <p className="text-sm font-medium">Penanda tangan {LABEL[role]}</p>
                  <Combobox options={options} value={chosen[role]} placeholder="Pilih pengurus..." searchPlaceholder="Cari nama..."
                    onValueChange={(v) => setChosen((c) => ({ ...c, [role]: v }))} className="w-full" />
                </div>
              ))}
            </div>
            <p className="text-xs text-muted-foreground">Laporan tetap bisa diubah selama belum ada yang menandatangani. Setelah ditandatangani, isian dikunci dan PDF tidak berubah lagi.</p>
            <div className="flex gap-2">
              <Button type="button" size="sm" disabled={pending || !chosen.ketua || !chosen.sekretaris} onClick={finalize}>
                {pending ? "Menyusun dokumen..." : "Buat tautan tanda tangan"}
              </Button>
              <Button type="button" size="sm" variant="ghost" disabled={pending} onClick={() => setOpen(false)}>Batal</Button>
            </div>
          </div>
        ))}
      </section>
    );
  }

  return (
    <section className="space-y-3 rounded-lg border border-border p-4">
      <div>
        <h2 className="flex items-center gap-2 font-semibold">
          {signed ? <><Lock className="h-4 w-4" /> Laporan Ditandatangani</> : <><PenLine className="h-4 w-4" /> Menunggu Tanda Tangan</>}
        </h2>
        <p className="text-xs text-muted-foreground">
          {signed ? "Isian terkunci. Cabut tanda tangan bila ada yang perlu diubah."
            : "Laporan masih bisa diubah; penanda selalu melihat versi terbaru."}{" "}
          Salin tautan lalu kirim ke orangnya; ia masuk dengan akunnya sendiri lalu menandatangani. (Diperbarui {requestedAt})
        </p>
      </div>
      {signers.map((s) => (
        <div key={s.role} className="flex flex-wrap items-center justify-between gap-2">
          <div className="min-w-0">
            <p className="text-sm font-medium">{s.name} <span className="font-normal text-muted-foreground">— {s.position}</span></p>
            <p className="flex items-center gap-1 text-xs text-muted-foreground">
              {s.signedAt ? <><CheckCircle2 className="h-3.5 w-3.5 text-green-600" /> Ditandatangani {s.signedAt}</>
                : s.hasAccount ? <><Clock className="h-3.5 w-3.5" /> Belum ditandatangani</>
                : "Belum punya akun, jadi belum bisa menandatangani. Buatkan akunnya dulu di Anggota."}
            </p>
          </div>
          {editable && !s.signedAt && s.hasAccount && (
            <Button type="button" variant="outline" size="sm" disabled={pending} onClick={() => copy(s.role)}>
              <Copy className="mr-1 h-4 w-4" /> Salin tautan
            </Button>
          )}
        </div>
      ))}
      {link && <p className="break-all rounded bg-muted/40 p-2 text-xs">{link}</p>}
      {editable && (
        <div className="border-t border-border pt-3 text-sm">
          {asking ? (
            <p className="flex flex-wrap items-center gap-2">
              {signed ? "Semua tanda tangan dihapus dan QR yang sudah tercetak menjadi tidak berlaku." : "Tautan yang sudah dikirim menjadi tidak berlaku."}
              <Button type="button" variant="destructive" size="sm" disabled={pending} onClick={undo}>{signed ? "Ya, cabut" : "Ya, batalkan"}</Button>
              <Button type="button" variant="ghost" size="sm" onClick={() => setAsking(false)}>Tidak</Button>
            </p>
          ) : <Button type="button" variant="outline" size="sm" onClick={() => setAsking(true)}>{signed ? "Cabut tanda tangan" : "Batalkan permintaan / ganti penanda"}</Button>}
        </div>
      )}
    </section>
  );
}
