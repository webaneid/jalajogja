"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { setAccessEnforcementAction } from "@/app/(dashboard)/app/[tenant]/pengurus/actions";

export function AccessEnforcement({ slug, enabled, isOwner, affected }: {
  slug: string; enabled: boolean; isOwner: boolean; affected: { name: string; email: string }[];
}) {
  const router = useRouter();
  const [asking, setAsking] = useState(false);
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();

  function save(next: boolean) {
    startTransition(async () => {
      const res = await setAccessEnforcementAction(slug, next);
      setAsking(false);
      if (!res.success) return setError(res.error);
      router.refresh();
    });
  }

  return (
    <section className="max-w-xl space-y-3 rounded-lg border border-border p-4">
      <div>
        <h2 className="text-sm font-semibold">Akses dashboard mengikuti periode</h2>
        <p className="text-xs text-muted-foreground">
          Bila menyala, selain owner hanya yang menjabat aktif di periode yang sedang berjalan yang bisa masuk. Data tetap ada.
        </p>
      </div>
      <p className="text-sm">Status: <strong>{enabled ? "Menyala" : "Mati"}</strong></p>
      <div className="text-sm">
        {affected.length === 0 ? (
          <p className="text-muted-foreground">Tidak ada akun yang {enabled ? "sedang tertutup" : "akan kehilangan akses"}.</p>
        ) : (
          <>
            <p>{affected.length} akun {enabled ? "sedang tidak bisa masuk" : "akan kehilangan akses"}:</p>
            <ul className="mt-1 list-disc pl-5 text-muted-foreground">
              {affected.map((a) => <li key={a.email}>{a.name} · {a.email}</li>)}
            </ul>
          </>
        )}
      </div>
      {error && <p className="text-sm text-destructive">{error}</p>}
      {!isOwner ? (
        <p className="text-xs text-muted-foreground">Hanya owner yang bisa mengubahnya.</p>
      ) : asking ? (
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-sm">Akun di atas langsung tidak bisa masuk. Nyalakan?</span>
          <button type="button" disabled={pending} onClick={() => save(true)} className="rounded-md bg-primary px-3 py-1.5 text-sm text-primary-foreground">Ya, nyalakan</button>
          <button type="button" onClick={() => setAsking(false)} className="rounded-md border border-border px-3 py-1.5 text-sm">Batal</button>
        </div>
      ) : (
        <button
          type="button"
          disabled={pending}
          onClick={() => (enabled ? save(false) : setAsking(true))}
          className="rounded-md border border-border px-3 py-1.5 text-sm font-medium hover:bg-muted/40"
        >
          {enabled ? "Matikan" : "Nyalakan"}
        </button>
      )}
    </section>
  );
}
