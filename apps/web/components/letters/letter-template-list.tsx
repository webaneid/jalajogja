"use client";

import { Can } from "@/components/dashboard/permission-context";
import { ResponsiveTable } from "@/components/ui/responsive-table";
import { useState, useTransition } from "react";
import Link from "next/link";
import { Pencil, Trash2, FileText } from "lucide-react";
import { deleteLetterTemplateAction } from "@/app/(dashboard)/app/[tenant]/letters/actions";

type Template = {
  id:       string;
  name:     string;
  type:     "outgoing" | "internal";
  isActive: boolean;
  createdAt: Date;
};

const TYPE_LABELS: Record<string, string> = {
  outgoing: "Surat Keluar",
  internal: "Nota Dinas",
};

type Props = {
  slug:      string;
  templates: Template[];
};

export function LetterTemplateList({ slug, templates: initial }: Props) {
  const [templates, setTemplates] = useState<Template[]>(initial);
  const [error, setError]         = useState("");
  const [pending, startTransition] = useTransition();

  function handleDelete(templateId: string) {
    const t = templates.find((x) => x.id === templateId);
    if (!confirm(`Hapus template "${t?.name}"?`)) return;
    setError("");

    startTransition(async () => {
      const res = await deleteLetterTemplateAction(slug, templateId);
      if (res.success) {
        setTemplates((prev) => prev.filter((x) => x.id !== templateId));
      } else {
        setError(res.error);
      }
    });
  }

  if (templates.length === 0) {
    return (
      <div className="rounded-lg border border-dashed border-border py-10 text-center">
        <FileText className="h-8 w-8 mx-auto text-muted-foreground/50 mb-3" />
        <p className="text-sm text-muted-foreground">Belum ada template surat</p>
        <p className="text-xs text-muted-foreground mt-1">
          Template berisi perihal dan isi surat yang bisa dipilih saat membuat surat baru.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-2">
      {error && <p className="text-sm text-destructive">{error}</p>}
      <ResponsiveTable
        rows={templates} rowKey={(t) => t.id} href={(t) => `/app/${slug}/letters/template/${t.id}/edit`} empty="Belum ada template surat."
        columns={[
          { key: "name", header: "Nama", card: "title", className: "min-w-44", cell: (t) => <span className="font-medium">{t.name}</span> },
          { key: "type", header: "Jenis", cell: (t) => <span className="text-muted-foreground">{TYPE_LABELS[t.type] ?? t.type}</span> },
          { key: "status", header: "Status", cell: (t) => <span className="text-muted-foreground">{t.isActive ? "Aktif" : "Nonaktif"}</span> },
          { key: "actions", header: "", card: "actions", cell: (t) => (
            <div className="flex justify-end gap-2">
              <Link href={`/app/${slug}/letters/template/${t.id}/edit`} title="Edit" className="text-muted-foreground hover:text-foreground"><Pencil className="h-4 w-4" /></Link>
              <Can action="delete" module="surat">
                <button type="button" onClick={() => handleDelete(t.id)} disabled={pending} title="Hapus" className="text-muted-foreground hover:text-destructive disabled:opacity-40"><Trash2 className="h-4 w-4" /></button>
              </Can>
            </div>
          ) },
        ]}
      />
    </div>
  );
}
