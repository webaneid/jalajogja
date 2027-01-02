"use client";

import { ResponsiveTable } from "@/components/ui/responsive-table";
import { Combobox } from "@/components/ui/combobox";
import { EMPTY_PICK, OrgMultiPicker, type OrgPick } from "@/components/ui/org-multi-picker";
import { saveCategoryTargetAction } from "@/app/(dashboard)/app/[tenant]/dokumen/send-actions";

import { Can } from "@/components/dashboard/permission-context";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  createDocumentCategoryAction,
  updateDocumentCategoryAction,
  deleteDocumentCategoryAction,
} from "@/app/(dashboard)/app/[tenant]/dokumen/actions";
import { Plus, Pencil, Trash2, FolderOpen, Folder } from "lucide-react";
import { CanSave } from "@/components/dashboard/permission-context";

// ─── Types ────────────────────────────────────────────────────────────────────

type CategoryRow = {
  id:       string;
  name:     string;
  slug:     string;
  parentId: string | null;
  sortOrder: number;
  docCount: number;
  metaTitle: string | null;
  metaDesc:  string | null;
};

// ─── DokumenCategoryClient ────────────────────────────────────────────────────

export function DokumenCategoryClient({
  slug,
  categories,
  send,
}: {
  slug:       string;
  categories: CategoryRow[];
  /** Hanya IKPM Pusat: tujuan bawaan saat dokumen kategori ini dikirim. */
  send: { options: { value: string; label: string }[]; targets: Record<string, OrgPick> } | null;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  // Form tambah/edit
  const [editId,     setEditId]     = useState<string | null>(null);
  const [formName,   setFormName]   = useState("");
  const [formParent, setFormParent] = useState<string | null>(null);
  const [error,      setError]      = useState<string | null>(null);
  const [pick,       setPick]       = useState<OrgPick>(EMPTY_PICK);
  // SEO ringan (Fase 2, docs/arsitektur-seo.md § 3.2) — override title/desc arsip dokumen terfilter
  const [metaTitle,  setMetaTitle]  = useState("");
  const [metaDesc,   setMetaDesc]   = useState("");

  const roots    = categories.filter((c) => c.parentId === null);
  const children = (parentId: string) => categories.filter((c) => c.parentId === parentId);

  function startEdit(cat: CategoryRow) {
    setEditId(cat.id);
    setFormName(cat.name);
    setFormParent(cat.parentId);
    setMetaTitle(cat.metaTitle ?? "");
    setMetaDesc(cat.metaDesc ?? "");
    setPick(send?.targets[cat.id] ?? EMPTY_PICK);
    setError(null);
  }

  function cancelEdit() {
    setEditId(null);
    setFormName("");
    setFormParent(null);
    setMetaTitle("");
    setMetaDesc("");
    setPick(EMPTY_PICK);
    setError(null);
  }

  function handleSubmit() {
    setError(null);
    if (!formName.trim()) { setError("Nama wajib diisi."); return; }

    const seoFields = { metaTitle: metaTitle.trim() || null, metaDesc: metaDesc.trim() || null };

    startTransition(async () => {
      const res = editId
        ? await updateDocumentCategoryAction(slug, editId, { name: formName, parentId: formParent, ...seoFields })
        : await createDocumentCategoryAction(slug, { name: formName, parentId: formParent, ...seoFields });

      if (!res.success) { setError(res.error); return; }
      const id = editId ?? (res as { data?: { id: string } }).data?.id;
      if (send && id) await saveCategoryTargetAction(slug, id, pick);
      cancelEdit();
      router.refresh();
    });
  }

  function handleDelete(cat: CategoryRow) {
    if (!confirm(`Hapus kategori "${cat.name}"?`)) return;
    startTransition(async () => {
      const res = await deleteDocumentCategoryAction(slug, cat.id);
      if (!res.success) { setError(res.error); return; }
      router.refresh();
    });
  }

  // Pohon kategori dijadikan baris rata dengan kedalaman
  const flat: (CategoryRow & { depth: number })[] = [];
  const walk = (cat: CategoryRow, depth: number) => {
    flat.push({ ...cat, depth });
    children(cat.id).forEach((sub) => walk(sub, depth + 1));
  };
  roots.forEach((cat) => walk(cat, 0));

  const targetField = send && (
    <div className="space-y-1">
      <Label className="text-xs">Tujuan kirim bawaan (opsional)</Label>
      <OrgMultiPicker value={pick} onChange={setPick} options={send.options} />
    </div>
  );

  function EditForm() {
    return (
      <div className="space-y-2">
        <div className="grid grid-cols-2 gap-2">
          <div className="space-y-1">
            <Label className="text-xs">Nama Kategori</Label>
            <Input
              value={formName}
              onChange={(e) => setFormName(e.target.value)}
              placeholder="Nama kategori"
              className="h-8 text-sm"
              onKeyDown={(e) => e.key === "Enter" && handleSubmit()}
            />
          </div>
          <div className="space-y-1">
            <Label className="text-xs">Induk (opsional)</Label>
            <Combobox clearable options={categories.filter((c) => c.id !== editId && c.parentId === null).map((c) => ({ value: c.id, label: c.name }))}
              value={formParent ?? ""} onValueChange={(v) => setFormParent(v || null)} placeholder="Tanpa induk (kategori utama)" />
          </div>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">SEO — Meta Title (opsional)</Label>
            <Input
              value={metaTitle}
              onChange={(e) => setMetaTitle(e.target.value)}
              placeholder="Kosongkan untuk pakai default"
              className="h-8 text-sm"
            />
          </div>
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">SEO — Meta Description (opsional)</Label>
            <Input
              value={metaDesc}
              onChange={(e) => setMetaDesc(e.target.value)}
              placeholder="Kosongkan untuk pakai default"
              className="h-8 text-sm"
            />
          </div>
        </div>
        {targetField}
        {error && <p className="text-xs text-destructive">{error}</p>}
        <div className="flex gap-2">
          <CanSave module="dokumen"><Button size="sm" onClick={handleSubmit} disabled={isPending}>
            {editId ? "Simpan" : "Tambah"}
          </Button></CanSave>
          <Button size="sm" variant="outline" onClick={cancelEdit}>
            Batal
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Form tambah baru */}
      {editId === null && (
        <div className="rounded-lg border border-border p-4 space-y-3 bg-muted/10">
          <p className="text-sm font-medium">Tambah Kategori Baru</p>
          <div className="grid grid-cols-2 gap-2">
            <div className="space-y-1">
              <Label className="text-xs">Nama Kategori</Label>
              <Input
                value={formName}
                onChange={(e) => setFormName(e.target.value)}
                placeholder="Misal: SOP Sekretaris"
                className="h-8 text-sm"
                onKeyDown={(e) => e.key === "Enter" && handleSubmit()}
              />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Induk (opsional)</Label>
              <Combobox clearable options={categories.filter((c) => c.id !== editId && c.parentId === null).map((c) => ({ value: c.id, label: c.name }))}
              value={formParent ?? ""} onValueChange={(v) => setFormParent(v || null)} placeholder="Tanpa induk (kategori utama)" />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div className="space-y-1">
              <Label className="text-xs text-muted-foreground">SEO — Meta Title (opsional)</Label>
              <Input
                value={metaTitle}
                onChange={(e) => setMetaTitle(e.target.value)}
                placeholder="Kosongkan untuk pakai default"
                className="h-8 text-sm"
              />
            </div>
            <div className="space-y-1">
              <Label className="text-xs text-muted-foreground">SEO — Meta Description (opsional)</Label>
              <Input
                value={metaDesc}
                onChange={(e) => setMetaDesc(e.target.value)}
                placeholder="Kosongkan untuk pakai default"
                className="h-8 text-sm"
              />
            </div>
          </div>
          {targetField}
          {error && <p className="text-xs text-destructive">{error}</p>}
          <Button size="sm" onClick={handleSubmit} disabled={isPending || !formName.trim()}>
            <Plus className="h-3.5 w-3.5 mr-1" />
            Tambah Kategori
          </Button>
        </div>
      )}

      <ResponsiveTable
        rows={flat} rowKey={(c) => c.id} empty="Belum ada kategori. Tambahkan kategori pertama di atas."
        replace={(cat) => editId === cat.id ? <><p className="mb-2 text-sm font-medium">Ubah: {cat.name}</p>{EditForm()}</> : null}
        columns={[
          { key: "name", header: "Kategori", card: "title", className: "min-w-56", cell: (cat) => (
            <span className="flex items-center gap-2 font-medium" style={{ paddingLeft: cat.depth * 20 }}>
              {children(cat.id).length > 0 ? <FolderOpen className="h-4 w-4 shrink-0 text-amber-500" /> : <Folder className="h-4 w-4 shrink-0 text-muted-foreground" />}
              {cat.name}
            </span>
          ) },
          { key: "docs", header: "Dokumen", cell: (cat) => <span className="text-muted-foreground">{cat.docCount}</span> },
          { key: "actions", header: "", card: "actions", cell: (cat) => (
            <div className="flex justify-end gap-1">
              <Button variant="ghost" size="icon" className="h-7 w-7" title="Edit" onClick={() => startEdit(cat)}><Pencil className="h-3.5 w-3.5" /></Button>
              <Can action="delete" module="dokumen">
                <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive hover:text-destructive" title="Hapus" onClick={() => handleDelete(cat)} disabled={isPending}><Trash2 className="h-3.5 w-3.5" /></Button>
              </Can>
            </div>
          ) },
        ]}
      />
    </div>
  );
}
