"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { addCabangAction, setCabangActiveAction } from "@/app/(dashboard)/app/[tenant]/pc-ikpm/actions";

const EMPTY = { nama: "", kode: "", kota: "", provinsi: "" };
const FIELDS = [["nama", "Nama PC IKPM *"], ["kode", "Kode (opsional)"], ["kota", "Kota"], ["provinsi", "Provinsi"]] as const;

export function AddCabangForm({ slug }: { slug: string }) {
  const router = useRouter();
  const [data, setData] = React.useState(EMPTY);
  const [pending, setPending] = React.useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setPending(true);
    try {
      const res = await addCabangAction(slug, data);
      if (res.success) { toast.success("PC IKPM ditambahkan."); setData(EMPTY); router.refresh(); }
      else toast.error(res.error);
    } finally { setPending(false); }
  }

  return (
    <form onSubmit={submit} className="grid gap-2 rounded-lg border border-border p-4 sm:grid-cols-5">
      {FIELDS.map(([key, label]) => (
        <Input key={key} aria-label={label} placeholder={label} value={data[key]} required={key === "nama"}
          onChange={(e) => setData((d) => ({ ...d, [key]: e.target.value }))} />
      ))}
      <Button type="submit" disabled={pending}>{pending ? "Menyimpan..." : "Tambah"}</Button>
    </form>
  );
}

/** Aktifkan/nonaktifkan dengan konfirmasi di tempat. */
export function CabangToggle({ slug, id, active, members }: { slug: string; id: string; active: boolean; members: number }) {
  const router = useRouter();
  const [asking, setAsking] = React.useState(false);
  const [pending, setPending] = React.useState(false);

  async function apply() {
    setPending(true);
    try {
      const res = await setCabangActiveAction(slug, id, !active);
      if (res.success) { setAsking(false); router.refresh(); } else toast.error(res.error);
    } finally { setPending(false); }
  }

  if (!asking) return (
    <div className="flex justify-end">
      <button type="button" onClick={() => setAsking(true)} className="text-xs font-medium text-primary hover:underline">
        {active ? "Nonaktifkan" : "Aktifkan"}
      </button>
    </div>
  );
  return (
    <div className="flex flex-wrap items-center justify-end gap-2 text-xs">
      <span className="text-muted-foreground">
        {active ? `Tidak bisa dipilih lagi${members ? `; ${members} anggota tetap tercatat` : ""}.` : "Bisa dipilih lagi."}
      </span>
      <Button type="button" size="sm" disabled={pending} onClick={apply}>Ya</Button>
      <Button type="button" size="sm" variant="outline" disabled={pending} onClick={() => setAsking(false)}>Batal</Button>
    </div>
  );
}
