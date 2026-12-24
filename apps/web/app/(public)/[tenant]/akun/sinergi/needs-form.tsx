"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { EcosystemPicker } from "@/components/ekosistem/ecosystem-picker";
import { saveMyNeedsAction } from "./actions";

export function NeedsForm({ initial }: { initial: string[] }) {
  const router = useRouter();
  const [value, setValue] = useState(initial);
  const [saved, setSaved] = useState(initial.join("|"));
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const dirty = value.join("|") !== saved;

  const save = () => start(async () => {
    setError(null);
    const res = await saveMyNeedsAction(value);
    if (!res.success) { setError(res.error); return; }
    setSaved(value.join("|"));
    router.refresh();
  });

  return (
    <div className="space-y-3">
      <EcosystemPicker direction="need" value={value} onChange={setValue} disabled={pending} />
      {error && <p className="text-sm text-destructive">{error}</p>}
      {dirty && (
        <button type="button" onClick={save} disabled={pending} className="btn btn-primary btn-sm">
          {pending ? "Menyimpan…" : "Simpan kebutuhan"}
        </button>
      )}
    </div>
  );
}
