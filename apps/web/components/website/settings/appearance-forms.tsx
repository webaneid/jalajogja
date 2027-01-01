"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { Check } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Combobox } from "@/components/ui/combobox";
import { CanSave } from "@/components/dashboard/permission-context";
import { HEADER_DESIGN_IDS, HEADER_DESIGN_LABELS, HEADER_DESIGNS, type HeaderDesignId } from "@/lib/header-designs";
import { FOOTER_DESIGN_IDS, FOOTER_DESIGN_LABELS, FOOTER_DESIGNS, type FooterDesignId } from "@/lib/footer-designs";
import { saveDesignSettingsAction, saveHomepageAction } from "@/app/(dashboard)/app/[tenant]/website/pengaturan/actions";
import { SectionCard } from "./section-card";

// ── Design Picker ─────────────────────────────────────────────────────────────

function DesignCard<T extends string>({
  id,
  label,
  description,
  selected,
  onSelect,
}: {
  id:          T;
  label:       string;
  description: string;
  selected:    boolean;
  onSelect:    (id: T) => void;
}) {
  return (
    <button
      type="button"
      onClick={() => onSelect(id)}
      className={`relative text-left border-2 rounded-xl p-4 transition-all w-full ${
        selected
          ? "border-primary bg-primary/5"
          : "border-border hover:border-primary/40 hover:bg-muted/40"
      }`}
    >
      {selected && (
        <span className="absolute top-2 right-2 h-5 w-5 rounded-full bg-primary flex items-center justify-center">
          <Check className="h-3 w-3 text-primary-foreground" />
        </span>
      )}
      {/* Wireframe preview */}
      <div className="mb-3 h-16 bg-muted/60 rounded-lg overflow-hidden flex flex-col p-1.5 gap-1">
        {id === "forcreator" ? (
          <>
            <div className="h-2 bg-primary/80 rounded-xs w-full" />
            <div className="flex justify-between items-center px-1 pt-1">
              <div className="h-3 w-6 bg-muted-foreground/40 rounded-xs" />
              <div className="flex gap-1">
                <div className="h-2 w-2 rounded-full bg-muted-foreground/30" />
                <div className="h-2 w-2 rounded-full bg-muted-foreground/30" />
              </div>
            </div>
            <div className="mt-auto h-2 bg-black/40 rounded-xs w-full" />
          </>
        ) : (
          <>
            <div className="h-2.5 bg-muted-foreground/30 rounded-sm w-3/4" />
            <div className="flex gap-1 mt-0.5">
              {[1,2,3].map((i) => <div key={i} className="h-1.5 bg-muted-foreground/20 rounded-sm w-8" />)}
            </div>
            <div className="mt-auto h-1.5 bg-muted-foreground/10 rounded-sm w-full" />
          </>
        )}
      </div>
      <p className="text-sm font-medium">{label}</p>
      <p className="text-xs text-muted-foreground mt-0.5 leading-snug">{description}</p>
    </button>
  );
}

export function HomepageForm({ slug, initial, pages }: { slug: string; initial: string; pages: { slug: string; title: string }[] }) {
  const [value, setValue] = useState(initial);
  const [saved, setSaved] = useState(initial);
  const [pending, start] = useTransition();

  const save = () => start(async () => {
    const res = await saveHomepageAction(slug, value);
    if (res.success) { setSaved(value); toast.success("Beranda disimpan."); }
    else toast.error(res.error ?? "Gagal menyimpan.");
  });

  return (
    <SectionCard title="Halaman beranda" description="Halaman yang pertama dilihat pengunjung website Anda.">
      {pages.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          Belum ada halaman terbit. <Link href={`/app/${slug}/website/pages`} className="underline">Buat halaman dulu</Link>.
        </p>
      ) : (
        <div className="flex flex-col gap-2 sm:flex-row">
          <Combobox className="sm:max-w-sm" value={value} onValueChange={setValue} placeholder="Pilih halaman..."
            options={pages.map((p) => ({ value: p.slug, label: p.title }))} />
          <CanSave module="website">
            <Button onClick={save} disabled={pending || value === saved}>{pending ? "Menyimpan..." : "Simpan"}</Button>
          </CanSave>
        </div>
      )}
    </SectionCard>
  );
}

export function DesignForm({ slug, header, footer }: { slug: string; header: HeaderDesignId; footer: FooterDesignId }) {
  const [headerDesign, setHeaderDesign] = useState(header);
  const [footerDesign, setFooterDesign] = useState(footer);
  const [pending, start] = useTransition();

  const save = () => start(async () => {
    const res = await saveDesignSettingsAction(slug, { headerDesign, footerDesign });
    if (res.success) toast.success("Desain disimpan.");
    else toast.error(res.error ?? "Gagal menyimpan.");
  });

  return (
    <SectionCard title="Header dan footer" description="Pilih bentuk bagian atas dan bawah website.">
      <p className="text-sm font-medium">Header (bagian atas)</p>
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
        {HEADER_DESIGN_IDS.map((id) => (
          <DesignCard key={id} id={id} label={HEADER_DESIGN_LABELS[id]} description={HEADER_DESIGNS[id].description}
            selected={headerDesign === id} onSelect={setHeaderDesign} />
        ))}
      </div>
      <p className="text-sm font-medium">Footer (bagian bawah)</p>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {FOOTER_DESIGN_IDS.map((id) => (
          <DesignCard key={id} id={id} label={FOOTER_DESIGN_LABELS[id]} description={FOOTER_DESIGNS[id].description}
            selected={footerDesign === id} onSelect={setFooterDesign} />
        ))}
      </div>
      <CanSave module="website">
        <Button onClick={save} disabled={pending}>{pending ? "Menyimpan..." : "Simpan desain"}</Button>
      </CanSave>
    </SectionCard>
  );
}
