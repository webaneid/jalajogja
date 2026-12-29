"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { Combobox } from "@/components/ui/combobox";
import { InviteShare } from "@/components/pengurus/invite-share";
import { setAccessRoleAction } from "@/app/(dashboard)/app/[tenant]/pengurus/actions";

const ROLES = [
  { value: "none", label: "Tidak diberi akses" },
  { value: "ketua", label: "Ketua" },
  { value: "sekretaris", label: "Sekretaris" },
  { value: "bendahara", label: "Bendahara" },
  { value: "divisi", label: "Ikut Divisi" },
] as const;

type Invite = { url: string; phone: string | null; emailedTo?: string };

export function AccessRolePanel({ slug, officerId, role, customRoleId, customRoles, draft, replaceHref }: {
  slug: string; officerId: string; role: string; customRoleId: string;
  customRoles: { id: string; name: string }[]; draft: boolean; replaceHref: string | null;
}) {
  const [value, setValue] = useState(role);
  const [custom, setCustom] = useState(customRoleId);
  const [message, setMessage] = useState<{ text: string; error?: boolean } | null>(null);
  const [invite, setInvite] = useState<Invite | null>(null);
  const [pending, startTransition] = useTransition();

  function save() {
    startTransition(async () => {
      const res = await setAccessRoleAction(slug, officerId, value as "none" | "ketua", custom || undefined);
      if (!res.success) return setMessage({ text: res.error, error: true });
      setInvite(res.data.invite ?? null);
      setMessage({ text: draft ? "Tersimpan. Berlaku saat periode diaktifkan." : "Tersimpan." });
    });
  }

  return (
    <div className="max-w-3xl space-y-3 rounded-xl border border-border bg-muted/30 p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-sm font-semibold">Akses Dashboard di Periode Ini</p>
          <p className="text-xs text-muted-foreground">Peran melekat pada periode; periode berikutnya bisa berbeda.</p>
        </div>
        {replaceHref && <Link href={replaceHref} className="text-sm text-primary hover:underline">Ganti pengurus</Link>}
      </div>
      <div className="flex flex-wrap gap-3">
        <div className="w-56">
          <Combobox options={role === "custom" ? [...ROLES, { value: "custom", label: "Role Kustom (lama)" }] : [...ROLES]} value={value} onValueChange={(v) => { setValue(v || "none"); setMessage(null); }} placeholder="Pilih peran..." />
        </div>
        {value === "custom" && (
          <div className="w-56">
            <Combobox options={customRoles.map((r) => ({ value: r.id, label: r.name }))} value={custom} onValueChange={setCustom} placeholder="Pilih role kustom..." />
          </div>
        )}
        <button
          type="button"
          onClick={save}
          disabled={pending || (value === "custom" && !custom)}
          className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-60"
        >
          Simpan Peran
        </button>
      </div>
      {message && <p className={`text-sm ${message.error ? "text-destructive" : "text-green-700"}`}>{message.text}</p>}
      {invite && (
        <div className="space-y-2">
          <p className="text-sm">{invite.emailedTo ? `Undangan dikirim ke ${invite.emailedTo}.` : "Belum punya akun — kirim link undangan ini:"}</p>
          <InviteShare url={invite.url} phone={invite.phone} />
        </div>
      )}
    </div>
  );
}
