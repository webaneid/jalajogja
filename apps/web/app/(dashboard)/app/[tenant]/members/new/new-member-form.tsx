"use client"

// Anggota baru: form yang sama dengan /akun/lengkapi (3 langkah), diisi admin.
import { LengkapiForm, type MemberData } from "@/app/(public)/[tenant]/akun/lengkapi/lengkapi-form"

export function NewMemberForm({ tenantProvinceId }: { tenantProvinceId: number | null }) {
  return <LengkapiForm admin={{ data: { tenantProvinceId } as MemberData }} />
}
