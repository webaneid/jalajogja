"use client"

import * as React from "react"
import { useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import { decideChangeAction } from "./actions"

export function DecideButtons({ slug, requestId }: { slug: string; requestId: string }) {
  const router = useRouter()
  const [error, setError] = React.useState<string | null>(null)
  const [pending, startTransition] = React.useTransition()

  function decide(approve: boolean) {
    setError(null)
    startTransition(async () => {
      const r = await decideChangeAction(slug, requestId, approve)
      if (!r.success) setError(r.error ?? "Gagal.")
      router.refresh()
    })
  }

  return (
    <div className="space-y-2">
      {error && <p className="text-sm text-destructive">{error}</p>}
      <div className="flex gap-2">
        <Button type="button" size="sm" disabled={pending} onClick={() => decide(true)}>Setujui</Button>
        <Button type="button" size="sm" variant="outline" disabled={pending} onClick={() => decide(false)}>Tolak</Button>
      </div>
    </div>
  )
}
