"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import { submitReportAction } from "@/app/(dashboard)/app/[tenant]/laporan/actions";

/** Kirim laporan final ke IKPM Pusat. Konfirmasi di tempat: PP menerima salinan dokumennya. */
export function SendToPp({ slug, id, editable, sentAt, changed }: {
  slug: string; id: string; editable: boolean; sentAt: string | null; changed: boolean;
}) {
  const router = useRouter();
  const [asking, setAsking] = React.useState(false);
  const [pending, setPending] = React.useState(false);

  async function send() {
    setPending(true);
    try {
      const res = await submitReportAction(slug, id);
      if (res.success) { toast.success("Laporan terkirim ke PP IKPM."); setAsking(false); router.refresh(); }
      else toast.error(res.error);
    } finally { setPending(false); }
  }

  return (
    <section className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border p-4">
      <div>
        <h2 className="font-semibold">Kirim ke PP IKPM</h2>
        <p className="text-sm text-muted-foreground">
          {!sentAt ? "Belum dikirim. PP menerima salinan laporan yang sudah ditandatangani ini."
            : changed ? `Dikirim ${sentAt}. Laporan sudah ditandatangani ulang sesudah itu: kirim ulang supaya PP menerima yang terbaru.`
            : `Sudah dikirim ${sentAt}.`}
        </p>
      </div>
      {editable && (asking ? (
        <div className="flex gap-2">
          <Button type="button" size="sm" disabled={pending} onClick={send}>{pending ? "Mengirim..." : "Ya, kirim"}</Button>
          <Button type="button" size="sm" variant="outline" disabled={pending} onClick={() => setAsking(false)}>Batal</Button>
        </div>
      ) : (
        <Button type="button" size="sm" variant={sentAt && !changed ? "outline" : "default"} onClick={() => setAsking(true)}>
          <Send className="size-4" /> {sentAt ? "Kirim ulang" : "Kirim ke PP"}
        </Button>
      ))}
    </section>
  );
}
