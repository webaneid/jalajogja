"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { PublicButton } from "@/components/website/public/ui/public-button";
import { signMinutesAction } from "../actions";

export function SignMinutesButton({ slug, token, version }: { slug: string; token: string; version: string }) {
  const router = useRouter();
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  return (
    <div className="space-y-2">
      <PublicButton variant="primary" size="lg" icon="check" className="btn-full" disabled={pending}
        onClick={() => start(async () => {
          setError("");
          const res = await signMinutesAction(slug, token, version);
          if (res.success) router.refresh(); else setError(res.error);
        })}>
        {pending ? "Memproses..." : "Tanda Tangani Notulen"}
      </PublicButton>
      {error && <p className="text-sm text-destructive">{error}</p>}
    </div>
  );
}
