"use client";

import { useRef, useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { PhoneInput } from "@/components/ui/phone-input";
import { updatePlatformIdentityAction } from "../actions";

type Identity = { name: string; logoUrl: string | null; color: string; email: string; whatsapp: string; address: string };

export function IdentityForm({ initial, canSave }: { initial: Identity; canSave: boolean }) {
  const [form, setForm] = useState(initial);
  const [uploading, setUploading] = useState(false);
  const [pending, start] = useTransition();
  const fileRef = useRef<HTMLInputElement>(null);
  const set = (patch: Partial<Identity>) => setForm((f) => ({ ...f, ...patch }));

  async function upload(file: File) {
    setUploading(true);
    try {
      const body = new FormData();
      body.append("file", file);
      body.append("kind", "brand");
      const res = await fetch("/api/platform/settings/upload-logo", { method: "POST", body });
      const data = (await res.json()) as { url?: string; error?: string };
      if (res.ok && data.url) { set({ logoUrl: data.url }); toast.success("Logo terunggah. Klik Simpan."); }
      else toast.error(data.error ?? "Gagal mengunggah logo.");
    } catch {
      toast.error("Gagal mengunggah logo.");
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  const save = () => start(async () => {
    const res = await updatePlatformIdentityAction(form);
    if ("error" in res) toast.error(res.error);
    else toast.success("Identitas Jalakarta disimpan.");
  });

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-sm font-semibold">Identitas Jalakarta</h2>
        <p className="text-xs text-muted-foreground mt-0.5">
          Nama, logo, warna, dan kontak platform. Akan dipakai di halaman depan jalakarta.com dan pendaftaran organisasi.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="brand-name">Nama platform</Label>
          <Input id="brand-name" value={form.name} maxLength={80} onChange={(e) => set({ name: e.target.value })} />
        </div>
        <div className="space-y-2">
          <Label htmlFor="brand-color">Warna utama</Label>
          <div className="flex gap-2">
            <input type="color" aria-label="Pilih warna" value={/^#[0-9a-fA-F]{6}$/.test(form.color) ? form.color : "#2563eb"}
              onChange={(e) => set({ color: e.target.value })} className="h-9 w-12 cursor-pointer rounded-md border border-input bg-background p-1" />
            <Input id="brand-color" value={form.color} maxLength={7} onChange={(e) => set({ color: e.target.value })} />
          </div>
        </div>
      </div>

      <div className="space-y-2">
        <Label>Logo</Label>
        <div className="flex items-center gap-3">
          {form.logoUrl && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={form.logoUrl} alt="Logo platform" className="max-h-16 rounded border border-border bg-muted object-contain p-1" />
          )}
          <Button type="button" variant="outline" size="sm" disabled={uploading || !canSave} onClick={() => fileRef.current?.click()}>
            {uploading ? "Mengunggah..." : form.logoUrl ? "Ganti logo" : "Unggah logo"}
          </Button>
          {form.logoUrl && canSave && (
            <Button type="button" variant="ghost" size="sm" onClick={() => set({ logoUrl: null })}>Hapus</Button>
          )}
        </div>
        <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/webp" className="hidden"
          onChange={(e) => e.target.files?.[0] && upload(e.target.files[0])} />
        <p className="text-xs text-muted-foreground">PNG, JPG, atau WebP. Maksimal 2 MB.</p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="brand-email">Email kontak</Label>
          <Input id="brand-email" type="email" value={form.email} onChange={(e) => set({ email: e.target.value })} />
        </div>
        <div className="relative">
          <PhoneInput label="WhatsApp kontak" optional value={form.whatsapp} onChange={(whatsapp) => set({ whatsapp })} />
        </div>
      </div>

      <div className="space-y-2">
        <Label htmlFor="brand-address">Alamat</Label>
        <Textarea id="brand-address" value={form.address} maxLength={500} onChange={(e) => set({ address: e.target.value })} />
      </div>

      {canSave
        ? <Button onClick={save} disabled={pending || uploading}>{pending ? "Menyimpan..." : "Simpan identitas"}</Button>
        : <p className="text-xs text-muted-foreground">Hanya owner atau admin platform yang bisa mengubah.</p>}
    </div>
  );
}
