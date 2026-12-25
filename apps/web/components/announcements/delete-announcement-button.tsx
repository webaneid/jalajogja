"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { deleteAnnouncementAction } from "@/app/(dashboard)/app/[tenant]/pengumuman/actions";

export function DeleteAnnouncementButton({ slug, id }: { slug: string; id: string }) {
  const router = useRouter();
  const [asking, setAsking] = useState(false);
  const [pending, start] = useTransition();

  if (!asking) {
    return <button type="button" onClick={() => setAsking(true)} className="text-xs text-destructive hover:underline">Hapus</button>;
  }
  return (
    <span className="flex items-center gap-2 text-xs">
      Hapus permanen?
      <button
        type="button"
        disabled={pending}
        onClick={() => start(async () => {
          const res = await deleteAnnouncementAction(slug, id);
          if (!res.success) alert(res.error ?? "Gagal menghapus.");
          router.refresh();
        })}
        className="font-semibold text-destructive hover:underline"
      >
        Ya
      </button>
      <button type="button" onClick={() => setAsking(false)} className="hover:underline">Batal</button>
    </span>
  );
}
