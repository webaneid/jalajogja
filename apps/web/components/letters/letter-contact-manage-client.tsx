"use client";

import { Can } from "@/components/dashboard/permission-context";
import { ResponsiveTable } from "@/components/ui/responsive-table";
import { useState, useTransition } from "react";
import { Plus, Pencil, Trash2, X, Check, BookUser } from "lucide-react";
import {
  createLetterContactAction,
  updateLetterContactAction,
  deleteLetterContactAction,
} from "@/app/(dashboard)/app/[tenant]/letters/actions";
import { WilayahSelect, type WilayahValue } from "@/components/ui/wilayah-select";
import { PhoneInput } from "@/components/ui/phone-input";
import { displayPhone } from "@/lib/phone";
import { CanSave } from "@/components/dashboard/permission-context";

type Contact = {
  id:           string;
  name:         string;
  title:        string | null;
  organization: string | null;
  addressDetail: string | null;
  provinceId:   number | null;
  regencyId:    number | null;
  districtId:   number | null;
  villageId:    number | null;
  provinceName: string | null;
  regencyName:  string | null;
  districtName: string | null;
  email:        string | null;
  phone:        string | null;
};

type Props = {
  slug:            string;
  initialContacts: Contact[];
};

type FormState = {
  name:          string;
  title:         string;
  organization:  string;
  addressDetail: string;
  wilayah:       WilayahValue;
  email:         string;
  phone:         string;
};

const EMPTY_FORM: FormState = {
  name: "", title: "", organization: "", addressDetail: "",
  wilayah: {}, email: "", phone: "",
};

function formatAddress(c: Contact): string {
  const parts: string[] = [];
  if (c.addressDetail) parts.push(c.addressDetail);
  if (c.districtName)  parts.push(c.districtName);
  if (c.regencyName)   parts.push(c.regencyName);
  if (c.provinceName)  parts.push(c.provinceName);
  return parts.join(", ");
}

export function LetterContactManageClient({ slug, initialContacts }: Props) {
  const [contacts,  setContacts]  = useState<Contact[]>(initialContacts);
  const [showForm,  setShowForm]  = useState(false);
  const [editId,    setEditId]    = useState<string | null>(null);
  const [form,      setForm]      = useState<FormState>(EMPTY_FORM);
  const [error,     setError]     = useState("");
  const [pending,   startTransition] = useTransition();

  function openNew() {
    setEditId(null);
    setForm(EMPTY_FORM);
    setError("");
    setShowForm(true);
  }

  function openEdit(c: Contact) {
    setEditId(c.id);
    setForm({
      name:          c.name,
      title:         c.title         ?? "",
      organization:  c.organization  ?? "",
      addressDetail: c.addressDetail ?? "",
      wilayah: {
        provinceId: c.provinceId ?? undefined,
        regencyId:  c.regencyId  ?? undefined,
        districtId: c.districtId ?? undefined,
        villageId:  c.villageId  ?? undefined,
      },
      email: c.email ?? "",
      phone: c.phone ?? "",
    });
    setError("");
    setShowForm(true);
  }

  function closeForm() {
    setShowForm(false);
    setEditId(null);
    setForm(EMPTY_FORM);
    setError("");
  }

  function handleSave() {
    if (!form.name.trim()) { setError("Nama wajib diisi."); return; }
    setError("");

    startTransition(async () => {
      const data = {
        name:          form.name.trim(),
        title:         form.title.trim()         || null,
        organization:  form.organization.trim()  || null,
        addressDetail: form.addressDetail.trim() || null,
        provinceId:    form.wilayah.provinceId   ?? null,
        regencyId:     form.wilayah.regencyId    ?? null,
        districtId:    form.wilayah.districtId   ?? null,
        villageId:     form.wilayah.villageId    ?? null,
        email:         form.email.trim()         || null,
        phone:         form.phone.trim()         || null,
      };

      if (editId) {
        const res = await updateLetterContactAction(slug, editId, data);
        if (res.success) {
          // Perbarui nama wilayah di local state — hanya provinceId/regencyId/districtId yang berubah
          // Karena WilayahSelect tidak expose nama, refresh tampilan dengan ID saja; nama akan muncul saat reload
          setContacts((prev) =>
            prev.map((c) =>
              c.id === editId
                ? {
                    ...c,
                    ...data,
                    // Reset display names — akan benar setelah halaman refresh
                    provinceName: data.provinceId === c.provinceId ? c.provinceName : null,
                    regencyName:  data.regencyId  === c.regencyId  ? c.regencyName  : null,
                    districtName: data.districtId === c.districtId ? c.districtName : null,
                  }
                : c
            )
          );
          closeForm();
        } else {
          setError(res.error);
        }
      } else {
        const res = await createLetterContactAction(slug, data);
        if (res.success) {
          setContacts((prev) => [
            ...prev,
            {
              id: res.contactId,
              ...data,
              provinceName: null,
              regencyName:  null,
              districtName: null,
            },
          ]);
          closeForm();
        } else {
          setError(res.error);
        }
      }
    });
  }

  function handleDelete(id: string, name: string) {
    if (!confirm(`Hapus kontak "${name}"?`)) return;
    setError("");

    startTransition(async () => {
      const res = await deleteLetterContactAction(slug, id);
      if (res.success) {
        setContacts((prev) => prev.filter((c) => c.id !== id));
      } else {
        setError(res.error);
      }
    });
  }

  return (
    <div className="space-y-4">
      {/* Tombol tambah */}
      <div className="flex justify-end">
        <button
          type="button"
          onClick={openNew}
          className="inline-flex items-center gap-2 rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90"
        >
          <Plus className="h-4 w-4" />
          Tambah Kontak
        </button>
      </div>

      {/* Form tambah/edit */}
      {showForm && (
        <div className="rounded-lg border border-border bg-muted/10 p-4 space-y-3">
          <div className="flex items-center justify-between mb-1">
            <p className="text-sm font-medium">{editId ? "Edit Kontak" : "Kontak Baru"}</p>
            <button type="button" onClick={closeForm} className="text-muted-foreground hover:text-foreground">
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="grid grid-cols-2 gap-3">
            {/* Nama */}
            <div className="col-span-2">
              <label className="text-xs text-muted-foreground">Nama *</label>
              <input
                type="text"
                value={form.name}
                onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                placeholder="Nama lengkap / instansi"
                className="mt-0.5 w-full rounded border border-input bg-background px-3 py-1.5 text-sm focus:outline-none focus:ring-1 focus:ring-ring"
              />
            </div>

            {/* Jabatan */}
            <div>
              <label className="text-xs text-muted-foreground">Jabatan</label>
              <input
                type="text"
                value={form.title}
                onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
                placeholder="Direktur, Kepala Dinas, dll"
                className="mt-0.5 w-full rounded border border-input bg-background px-3 py-1.5 text-sm focus:outline-none focus:ring-1 focus:ring-ring"
              />
            </div>

            {/* Instansi */}
            <div>
              <label className="text-xs text-muted-foreground">Instansi / Organisasi</label>
              <input
                type="text"
                value={form.organization}
                onChange={(e) => setForm((f) => ({ ...f, organization: e.target.value }))}
                placeholder="Nama instansi"
                className="mt-0.5 w-full rounded border border-input bg-background px-3 py-1.5 text-sm focus:outline-none focus:ring-1 focus:ring-ring"
              />
            </div>

            {/* Telepon */}
            <div>
              <PhoneInput
                label="Telepon"
                optional
                value={form.phone}
                onChange={(v) => setForm((f) => ({ ...f, phone: v }))}
              />
            </div>

            {/* Email */}
            <div>
              <label className="text-xs text-muted-foreground">Email</label>
              <input
                type="email"
                value={form.email}
                onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
                placeholder="email@contoh.com"
                className="mt-0.5 w-full rounded border border-input bg-background px-3 py-1.5 text-sm focus:outline-none focus:ring-1 focus:ring-ring"
              />
            </div>

            {/* Detail alamat */}
            <div className="col-span-2">
              <label className="text-xs text-muted-foreground">Detail Alamat</label>
              <input
                type="text"
                value={form.addressDetail}
                onChange={(e) => setForm((f) => ({ ...f, addressDetail: e.target.value }))}
                placeholder="Jl. Contoh No. 1, RT 01/RW 02"
                className="mt-0.5 w-full rounded border border-input bg-background px-3 py-1.5 text-sm focus:outline-none focus:ring-1 focus:ring-ring"
              />
            </div>

            {/* Wilayah */}
            <div className="col-span-2">
              <label className="text-xs text-muted-foreground block mb-1.5">Wilayah</label>
              <WilayahSelect
                defaultValue={form.wilayah}
                onChange={(val) => setForm((f) => ({ ...f, wilayah: val }))}
                tenantSlug={slug}
              />
            </div>
          </div>

          {error && <p className="text-xs text-destructive">{error}</p>}

          <div className="flex gap-2 justify-end pt-1">
            <button
              type="button"
              onClick={closeForm}
              className="rounded border border-border px-3 py-1.5 text-sm hover:bg-muted/40"
            >
              Batal
            </button>
            <CanSave module="surat"><button
              type="button"
              onClick={handleSave}
              disabled={pending}
              className="inline-flex items-center gap-1.5 rounded-md bg-primary px-3 py-1.5 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-60"
            >
              <Check className="h-3.5 w-3.5" />
              {editId ? "Simpan Perubahan" : "Tambah Kontak"}
            </button></CanSave>
          </div>
        </div>
      )}

      {error && !showForm && <p className="text-sm text-destructive">{error}</p>}

      <ResponsiveTable
        rows={contacts} rowKey={(c) => c.id}
        empty={<><BookUser className="mx-auto mb-3 h-8 w-8 text-muted-foreground/40" />Belum ada kontak tersimpan. Tambah kontak untuk penerima surat keluar atau surat massal.</>}
        columns={[
          { key: "name", header: "Nama", card: "title", className: "min-w-44", cell: (c) => <span className="font-medium">{c.name}</span> },
          { key: "org", header: "Jabatan / Instansi", cell: (c) => <span className="text-muted-foreground">{[c.title, c.organization].filter(Boolean).join(", ") || "—"}</span> },
          { key: "contact", header: "Kontak", cell: (c) => (
            <span className="text-muted-foreground">
              {c.phone && <span className="block">{displayPhone(c.phone)}</span>}
              {c.email && <span className="block break-all">{c.email}</span>}
              {!c.phone && !c.email && "—"}
            </span>
          ) },
          { key: "address", header: "Alamat", cell: (c) => <span className="text-muted-foreground">{formatAddress(c) || "—"}</span> },
          { key: "actions", header: "", card: "actions", cell: (c) => (
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => openEdit(c)} className="text-muted-foreground hover:text-foreground" title="Edit kontak"><Pencil className="h-4 w-4" /></button>
              <Can action="delete" module="surat">
                <button type="button" onClick={() => handleDelete(c.id, c.name)} disabled={pending} className="text-muted-foreground hover:text-destructive disabled:opacity-40" title="Hapus kontak"><Trash2 className="h-4 w-4" /></button>
              </Can>
            </div>
          ) },
        ]}
      />
    </div>
  );
}
