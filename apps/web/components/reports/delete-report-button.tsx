"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { deleteReportAction } from "@/app/(dashboard)/app/[tenant]/laporan/actions";

export function DeleteReportButton({ slug, id }: { slug: string; id: string }) {
  const router = useRouter();
  const [asking, setAsking] = useState(false);
  const [pending, start] = useTransition();

  if (!asking) {
    return <button type="button" onClick={() => setAsking(true)} className="text-sm text-destructive hover:underline">Hapus laporan</button>;
  }
  return (
    <span className="flex flex-wrap items-center gap-2 text-sm">
      Hapus isian laporan ini? Kegiatan tetap tersimpan.
      <button type="button" disabled={pending} className="font-semibold text-destructive hover:underline"
        onClick={() => start(async () => {
          const res = await deleteReportAction(slug, id);
          if (!res.success) { toast.error(res.error); return; }
          router.push(`/app/${slug}/laporan`);
          router.refresh();
        })}>Ya</button>
      <button type="button" onClick={() => setAsking(false)} className="hover:underline">Batal</button>
    </span>
  );
}
