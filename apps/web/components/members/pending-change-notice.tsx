"use client"

import * as React from "react"
import { useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import { InviteShare } from "@/components/pengurus/invite-share"
import { cancelMemberChangeAction } from "@/app/(dashboard)/app/[tenant]/members/actions"

export function PendingChangeNotice({ slug, memberId, request, url, phone, canCancel }: {
  slug: string; memberId: string; request: { id: string; fields: string[] }
  url: string; phone?: string | null; canCancel: boolean
}) {
  const router = useRouter()
  const [pending, startTransition] = React.useTransition()

  return (
    <div className="mb-4 space-y-2 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
      <p>
        <span className="font-medium">Menunggu persetujuan anggota:</span> {request.fields.join(", ")}.
        {" "}Data lama tetap berlaku sampai disetujui.
      </p>
      {canCancel && (
        <>
          <InviteShare url={url} phone={phone}
            message="Assalamu'alaikum, ada perubahan data keanggotaan Anda yang menunggu persetujuan. Masuk dan putuskan di:" />
          <Button type="button" size="sm" variant="ghost" disabled={pending}
            onClick={() => startTransition(async () => { await cancelMemberChangeAction(slug, memberId, request.id); router.refresh() })}>
            Batalkan permintaan
          </Button>
        </>
      )}
    </div>
  )
}
