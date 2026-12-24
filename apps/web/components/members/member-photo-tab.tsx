"use client"

import * as React from "react"
import { useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import { PhotoPickerField } from "@/components/members/wizard/step5-pesantren"
import { getEditToken } from "@/components/members/edit-lock"
import { saveMemberPhotoAction } from "@/app/(dashboard)/app/[tenant]/members/actions"
import { CanSave } from "@/components/dashboard/permission-context";

export function MemberPhotoTab({ slug, memberId, photoUrl }: { slug: string; memberId: string; photoUrl: string }) {
  const router = useRouter()
  const [value, setValue] = React.useState(photoUrl)
  const [msg, setMsg] = React.useState<string | null>(null)
  const [pending, startTransition] = React.useTransition()

  function save() {
    setMsg(null)
    startTransition(async () => {
      const r = await saveMemberPhotoAction(slug, memberId, value || null, getEditToken())
      setMsg(r.success ? "Foto tersimpan." : (r.error ?? "Gagal menyimpan."))
      if (r.success) router.refresh()
    })
  }

  return (
    <div className="space-y-3">
      <PhotoPickerField slug={slug} label="Foto Profil" value={value} onChange={setValue} disabled={pending} />
      {msg && <p className="text-sm text-muted-foreground">{msg}</p>}
      <CanSave module="anggota"><Button type="button" onClick={save} disabled={pending || value === photoUrl}>
        {pending ? "Menyimpan..." : "Simpan Foto"}
      </Button></CanSave>
    </div>
  )
}
