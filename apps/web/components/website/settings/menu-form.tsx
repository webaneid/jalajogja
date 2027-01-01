"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { CanSave } from "@/components/dashboard/permission-context";
import { NavMenuEditor } from "@/components/settings/nav-menu-editor";
import type { NavMenu } from "@/lib/nav-menu";
import { toEditorItems, toNavMenu, type EditorItem } from "@/lib/nav-menu-editor";
import { saveNavMenuAction } from "@/app/(dashboard)/app/[tenant]/website/pengaturan/actions";
import { SectionCard } from "./section-card";

export function MenuForm({ slug, initial }: { slug: string; initial: NavMenu }) {
  const [items, setItems] = useState<EditorItem[]>(() => toEditorItems(initial));
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const save = () => start(async () => {
    setError(null);
    const res = await saveNavMenuAction(slug, toNavMenu(items));
    if (res.success) toast.success("Menu disimpan.");
    else setError(res.error ?? "Gagal menyimpan.");
  });

  return (
    <SectionCard title="Menu navigasi"
      description="Seret untuk mengurutkan, geser ke kanan untuk menjadikannya submenu (maksimal dua tingkat). Tampil di header dan footer website.">
      <NavMenuEditor slug={slug} items={items} onChange={setItems} />
      {error && <p className="text-sm text-destructive">{error}</p>}
      <CanSave module="website">
        <Button onClick={save} disabled={pending}>{pending ? "Menyimpan..." : "Simpan menu"}</Button>
      </CanSave>
    </SectionCard>
  );
}
