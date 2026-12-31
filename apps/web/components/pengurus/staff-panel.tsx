"use client";

import { ResponsiveTable } from "@/components/ui/responsive-table";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Combobox } from "@/components/ui/combobox";
import { PhoneInput } from "@/components/ui/phone-input";
import {
  addStaffAction, deleteStaffAction, resendStaffInviteAction, setStaffActiveAction,
} from "@/app/(dashboard)/app/[tenant]/pengurus/staf/actions";

type Role = "ketua" | "sekretaris" | "bendahara" | "custom";
type Staff = { id: string; name: string; email: string; position: string; isActive: boolean; accessRole: Role; accepted: boolean };

const ROLE_LABEL: Record<Role, string> = { ketua: "Ketua", sekretaris: "Sekretaris", bendahara: "Bendahara", custom: "Role Kustom" };
const EMPTY = { memberId: "", name: "", email: "", phone: "", position: "", role: "custom" as Role, customRoleId: "" };
const inputCls = "w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-ring";
const link = "text-sm text-primary hover:underline disabled:opacity-50";

export function StaffPanel({ slug, termId, status, staff, customRoles, members }: {
  slug: string; termId: string; status: "draft" | "active" | "closed";
  staff: Staff[]; customRoles: { id: string; name: string }[];
  members: { value: string; label: string }[];
}) {
  const [fromMember, setFromMember] = useState(true);
  const router = useRouter();
  const [form, setForm] = useState(EMPTY);
  const [deleting, setDeleting] = useState<string | null>(null);
  const [message, setMessage] = useState<{ text: string; error?: boolean } | null>(null);
  const [pending, startTransition] = useTransition();
  const closed = status === "closed";
  const set = (patch: Partial<typeof EMPTY>) => setForm((f) => ({ ...f, ...patch }));

  function run(action: () => Promise<{ success: boolean; error?: string; notice?: string }>, done?: () => void) {
    startTransition(async () => {
      const res = await action();
      setMessage(res.success ? (res.notice ? { text: res.notice } : null) : { text: res.error ?? "Gagal.", error: true });
      if (res.success) done?.();
      router.refresh();
    });
  }

  return (
    <div className="space-y-5">
      <ResponsiveTable
        rows={staff} rowKey={(s) => s.id} empty="Belum ada staf di periode ini."
        columns={[
          { key: "name", header: "Nama", card: "title", className: "min-w-44", cell: (s) => <span className="font-medium">{s.name}</span> },
          { key: "position", header: "Jabatan", cell: (s) => <span className="text-muted-foreground">{s.position}</span> },
          { key: "email", header: "Email", cell: (s) => <span className="break-all text-muted-foreground">{s.email}</span> },
          { key: "role", header: "Peran", cell: (s) => <span className="text-muted-foreground">{ROLE_LABEL[s.accessRole]}</span> },
          { key: "status", header: "Status", cell: (s) => <span className="text-muted-foreground">{!s.isActive ? "Nonaktif" : s.accepted ? "Sudah punya akun" : "Belum menerima undangan"}</span> },
          ...(closed ? [] : [{ key: "actions", header: "", card: "actions" as const, cell: (s: Staff) => (
            <div className="flex flex-wrap items-center justify-end gap-3">
              {deleting === s.id ? (
                <>
                  <span className="text-sm">Hapus permanen?</span>
                  <button type="button" className={link} disabled={pending} onClick={() => run(() => deleteStaffAction(slug, s.id), () => setDeleting(null))}>Ya, hapus</button>
                  <button type="button" className={link} onClick={() => setDeleting(null)}>Batal</button>
                </>
              ) : (
                <>
                  {status === "active" && s.isActive && !s.accepted && (
                    <button type="button" className={link} disabled={pending} onClick={() => run(() => resendStaffInviteAction(slug, s.id))}>Kirim ulang</button>
                  )}
                  <button type="button" className={link} disabled={pending} onClick={() => run(() => setStaffActiveAction(slug, s.id, !s.isActive))}>{s.isActive ? "Nonaktifkan" : "Aktifkan"}</button>
                  <button type="button" className="text-sm text-destructive hover:underline" onClick={() => setDeleting(s.id)}>Hapus</button>
                </>
              )}
            </div>
          ) }]),
        ]}
      />

      {message && <p className={`text-sm ${message.error ? "text-destructive" : "text-green-700"}`}>{message.text}</p>}

      {!closed && (
        <form
          className="space-y-3 rounded-lg border border-border p-4"
          onSubmit={(e) => {
            e.preventDefault();
            const person = fromMember ? { memberId: form.memberId, name: "", email: "", phone: "" } : { memberId: undefined };
            run(() => addStaffAction(slug, { termId, ...form, ...person, customRoleId: form.customRoleId || undefined }), () => setForm(EMPTY));
          }}
        >
          <p className="text-sm font-medium">Tambah Staf</p>
          <div className="flex flex-wrap gap-4 text-sm">
            {[[true, "Dari anggota (disarankan)"], [false, "Orang luar"]].map(([value, label]) => (
              <label key={String(value)} className="flex cursor-pointer items-center gap-2">
                <input type="radio" checked={fromMember === value} onChange={() => setFromMember(value as boolean)} className="accent-primary" />
                {label}
              </label>
            ))}
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            {fromMember ? (
              <div>
                <Combobox options={members} value={form.memberId} onValueChange={(memberId) => set({ memberId })} placeholder="Cari anggota... *" />
                <p className="mt-1 text-xs text-muted-foreground">Nama, email, dan nomor diambil dari data anggota.</p>
              </div>
            ) : (
              <>
                <input className={inputCls} placeholder="Nama *" value={form.name} onChange={(e) => set({ name: e.target.value })} />
                <input className={inputCls} type="email" placeholder="Email * (undangan dikirim ke sini)" value={form.email} onChange={(e) => set({ email: e.target.value })} />
                <PhoneInput key={staff.length} label="Nomor HP" optional value={form.phone} onChange={(phone) => set({ phone })} />
              </>
            )}
            <input className={inputCls} placeholder="Jabatan * (mis. Admin Website)" value={form.position} onChange={(e) => set({ position: e.target.value })} />
            <Combobox
              options={(Object.keys(ROLE_LABEL) as Role[]).map((r) => ({ value: r, label: ROLE_LABEL[r] }))}
              value={form.role}
              onValueChange={(v) => set({ role: (v || "custom") as Role })}
              placeholder="Peran..."
            />
            {form.role === "custom" && (
              <Combobox
                options={customRoles.map((r) => ({ value: r.id, label: r.name }))}
                value={form.customRoleId}
                onValueChange={(customRoleId) => set({ customRoleId })}
                placeholder="Pilih role kustom..."
              />
            )}
          </div>
          <button
            type="submit"
            disabled={pending || (fromMember ? !form.memberId : !form.name.trim() || !form.email.trim()) || !form.position.trim() || (form.role === "custom" && !form.customRoleId)}
            className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-60"
          >
            Tambah
          </button>
        </form>
      )}
    </div>
  );
}
