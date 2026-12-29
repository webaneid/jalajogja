"use client";

import { useState, useTransition } from "react";
import { Combobox } from "@/components/ui/combobox";
import { TERM_YEARS_OPTIONS } from "@/lib/officer-term";
import { saveTermYearsAction } from "@/app/(dashboard)/app/[tenant]/pengurus/pengaturan/actions";

export function TermYearsForm({ slug, initial }: { slug: string; initial: number | null }) {
  const [years, setYears] = useState(initial ? String(initial) : "");
  const [message, setMessage] = useState<{ text: string; error?: boolean } | null>(null);
  const [pending, startTransition] = useTransition();

  function save() {
    startTransition(async () => {
      const res = await saveTermYearsAction(slug, Number(years));
      setMessage(res.error ? { text: res.error, error: true } : { text: "Tersimpan." });
    });
  }

  return (
    <div className="space-y-3">
      <div className="w-56">
        <Combobox
          options={TERM_YEARS_OPTIONS.map((n) => ({ value: String(n), label: `${n} tahun` }))}
          value={years}
          onValueChange={(v) => { setYears(v); setMessage(null); }}
          placeholder="Pilih lama masa..."
        />
      </div>
      {message && <p className={`text-sm ${message.error ? "text-destructive" : "text-green-700"}`}>{message.text}</p>}
      <button
        type="button"
        onClick={save}
        disabled={pending || !years}
        className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-60"
      >
        {pending ? "Menyimpan..." : "Simpan"}
      </button>
    </div>
  );
}
