"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { receiveLetterAction } from "@/app/(dashboard)/app/[tenant]/letters/send-actions";

export function ReceiveButton({ slug, letterId }: { slug: string; letterId: string }) {
  const router = useRouter();
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  return (
    <div className="space-y-1">
      <button type="button" disabled={pending}
        className="rounded-md bg-primary px-5 py-2 text-sm font-medium text-primary-foreground disabled:opacity-60"
        onClick={() => start(async () => {
          const r = await receiveLetterAction(slug, letterId);
          if (!r.success) setError(r.error);
          router.refresh();
        })}>
        {pending ? "Memproses…" : "Terima Surat"}
      </button>
      {error && <p className="text-sm text-destructive">{error}</p>}
    </div>
  );
}
