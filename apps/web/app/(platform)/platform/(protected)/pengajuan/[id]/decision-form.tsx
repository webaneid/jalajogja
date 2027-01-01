"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { decideApplicationAction } from "../actions";

const LABEL = { setujui: "Setujui dan buat organisasi", perbaikan: "Minta perbaikan", tolak: "Tolak" } as const;
type Decision = keyof typeof LABEL;

export function DecisionForm({ id }: { id: string }) {
  const router = useRouter();
  const [note, setNote] = useState("");
  const [chosen, setChosen] = useState<Decision | null>(null);
  const [pending, start] = useTransition();

  const run = (decision: Decision) => start(async () => {
    const { error } = await decideApplicationAction(id, decision, note);
    if (error) toast.error(error, { duration: 10000 });
    else toast.success("Keputusan disimpan dan email dikirim.");
    setChosen(null);
    router.refresh();
  });

  return (
    <div className="space-y-3 rounded-xl border border-border bg-background p-4">
      <div className="space-y-1.5">
        <Label htmlFor="note">Catatan untuk pemohon (wajib untuk perbaikan dan tolak)</Label>
        <Textarea id="note" value={note} maxLength={1000} onChange={(e) => setNote(e.target.value)} />
      </div>
      {chosen ? (
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <span>Yakin: {LABEL[chosen].toLowerCase()}?</span>
          <Button size="sm" disabled={pending} onClick={() => run(chosen)}>{pending ? "Memproses..." : "Ya"}</Button>
          <Button size="sm" variant="outline" disabled={pending} onClick={() => setChosen(null)}>Batal</Button>
        </div>
      ) : (
        <div className="flex flex-wrap gap-2">
          <Button size="sm" onClick={() => setChosen("setujui")}>{LABEL.setujui}</Button>
          <Button size="sm" variant="outline" onClick={() => setChosen("perbaikan")}>{LABEL.perbaikan}</Button>
          <Button size="sm" variant="destructive" onClick={() => setChosen("tolak")}>{LABEL.tolak}</Button>
        </div>
      )}
    </div>
  );
}
