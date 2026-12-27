"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { createReportAction } from "@/app/(dashboard)/app/[tenant]/laporan/actions";

export function CreateReportForm({ slug, defaultYear }: { slug: string; defaultYear: number }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [pending, start] = useTransition();
  const period = (y: string) => ({ year: y, periodStart: `${y}-01-01`, periodEnd: `${y}-12-31` });
  const [data, setData] = useState(period(String(defaultYear)));

  function submit(e: React.FormEvent) {
    e.preventDefault();
    start(async () => {
      const res = await createReportAction(slug, data);
      if (!res.success) { toast.error(res.error); return; }
      router.push(`/app/${slug}/laporan/${res.id}`);
    });
  }

  return (
    <>
      <Button type="button" onClick={() => setOpen(true)}>Buat Laporan</Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader><DialogTitle>Buat Laporan Tahunan</DialogTitle></DialogHeader>
          <form onSubmit={submit} className="space-y-4">
            <label className="flex flex-col gap-1.5 text-sm font-medium">
              Tahun pelaporan
              <Input inputMode="numeric" value={data.year}
                onChange={(e) => {
                  const y = e.target.value.replace(/\D/g, "").slice(0, 4);
                  setData(y.length === 4 ? period(y) : { ...data, year: y });
                }} />
            </label>
            <div className="grid grid-cols-2 gap-3">
              <label className="flex flex-col gap-1.5 text-sm font-medium">
                Periode dari
                <Input type="date" value={data.periodStart} onChange={(e) => setData({ ...data, periodStart: e.target.value })} />
              </label>
              <label className="flex flex-col gap-1.5 text-sm font-medium">
                Sampai
                <Input type="date" value={data.periodEnd} onChange={(e) => setData({ ...data, periodEnd: e.target.value })} />
              </label>
            </div>
            <p className="text-xs text-muted-foreground">Periode boleh diubah bila tidak sama dengan Januari–Desember.</p>
            <Button type="submit" disabled={pending} className="w-full">{pending ? "Membuat..." : "Buat"}</Button>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
