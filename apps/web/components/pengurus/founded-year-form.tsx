"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { saveFoundedYearAction } from "@/app/(dashboard)/app/[tenant]/pengurus/history-actions";

export function FoundedYearForm({ slug, year }: { slug: string; year: number | null }) {
  const [value, setValue] = useState(year ? String(year) : "");
  const [pending, start] = useTransition();
  return (
    <form className="flex flex-wrap items-end gap-2" onSubmit={(e) => {
      e.preventDefault();
      start(async () => {
        const r = await saveFoundedYearAction(slug, value ? Number(value) : null);
        if (r.success) toast.success("Tahun berdiri disimpan.");
        else toast.error("error" in r ? r.error : "Gagal menyimpan.");
      });
    }}>
      <label className="space-y-1 text-sm">Organisasi berdiri sejak (tahun)
        <Input type="number" min={1900} max={2100} placeholder="mis. 2009" value={value} onChange={(e) => setValue(e.target.value)} className="w-40" />
      </label>
      <Button type="submit" variant="outline" disabled={pending}>Simpan</Button>
    </form>
  );
}
