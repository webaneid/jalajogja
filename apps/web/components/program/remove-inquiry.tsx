"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { removeInquiryAction } from "@/app/(dashboard)/app/[tenant]/members/sinergi/program/actions";

export function RemoveInquiry({ slug, id }: { slug: string; id: string }) {
  const router = useRouter();
  const [ask, setAsk] = useState(false);
  const [pending, start] = useTransition();
  if (!ask) return <button type="button" className="text-xs text-destructive underline" onClick={() => setAsk(true)}>Hapus</button>;
  return (
    <span className="flex gap-3 text-xs">
      Hapus kiriman ini?
      <button type="button" disabled={pending} className="font-semibold text-destructive underline"
        onClick={() => start(async () => {
          const res = await removeInquiryAction(slug, id);
          if (!res.ok) alert(res.error);
          router.refresh();
        })}>Ya</button>
      <button type="button" className="underline" onClick={() => setAsk(false)}>Batal</button>
    </span>
  );
}
