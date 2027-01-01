"use client";

import { useState, useTransition } from "react";
import { Button }   from "@/components/ui/button";
import { Label }    from "@/components/ui/label";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { Check } from "lucide-react";
import type { NavMenu } from "@/lib/nav-menu";
import { toEditorItems, toNavMenu, type EditorItem } from "@/lib/nav-menu-editor";
import { NavMenuEditor } from "@/components/settings/nav-menu-editor";
import {
  HEADER_DESIGN_IDS, HEADER_DESIGN_LABELS, HEADER_DESIGNS, type HeaderDesignId,
} from "@/lib/header-designs";
import {
  FOOTER_DESIGN_IDS, FOOTER_DESIGN_LABELS, FOOTER_DESIGNS, type FooterDesignId,
} from "@/lib/footer-designs";
import {
  saveWebsiteSettingsAction,
  saveDesignSettingsAction,
} from "@/app/(dashboard)/app/[tenant]/settings/website/actions";
import { CanSave } from "@/components/dashboard/permission-context";

type PageOption = { slug: string; title: string };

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

// ── WebsiteSettingsClient ─────────────────────────────────────────────────────

type Props = {
  slug:                 string;
  initialMenu:          NavMenu;
  initialHome:          string;
  initialHeaderDesign:  HeaderDesignId;
  initialFooterDesign:  FooterDesignId;
  pages:                PageOption[];
};

export function WebsiteSettingsClient({
  slug,
  initialMenu,
  initialHome,
  initialHeaderDesign,
  initialFooterDesign,
  pages,
}: Props) {
  const [menu,         setMenu]         = useState<EditorItem[]>(() => toEditorItems(initialMenu));
  const [menuError,    setMenuError]    = useState<string | null>(null);
  const [homePage,     setHomePage]     = useState(initialHome);
  const [headerDesign, setHeaderDesign] = useState<HeaderDesignId>(initialHeaderDesign);
  const [footerDesign, setFooterDesign] = useState<FooterDesignId>(initialFooterDesign);

  const [isPending,     start]     = useTransition();
  const [isDesignPend,  startDes]  = useTransition();
  const [saved,         setSaved]  = useState(false);
  const [designSaved,   setDesSaved] = useState(false);

  function handleSave() {
    start(async () => {
      setMenuError(null);
      const res = await saveWebsiteSettingsAction(slug, {
        homepageSlug: homePage,
        navMenu:      toNavMenu(menu),
      });
      if (res.success) {
        setSaved(true);
        setTimeout(() => setSaved(false), 2500);
      } else {
        setMenuError(res.error ?? "Gagal menyimpan.");
      }
    });
  }

  function handleDesignSave() {
    startDes(async () => {
      const res = await saveDesignSettingsAction(slug, { headerDesign, footerDesign });
      if (res.success) {
        setDesSaved(true);
        setTimeout(() => setDesSaved(false), 2500);
      }
    });
  }

  return (
    <div className="space-y-10">
      {/* ── Halaman Beranda ── */}
      <div className="space-y-3">
        <div>
          <Label className="text-sm font-semibold">Halaman Beranda</Label>
          <p className="text-xs text-muted-foreground mt-0.5">
            Halaman yang tampil di URL utama (/) website Anda.
          </p>
        </div>
        <Select value={homePage} onValueChange={setHomePage}>
          <SelectTrigger className="w-full max-w-sm">
            <SelectValue placeholder="Pilih halaman beranda..." />
          </SelectTrigger>
          <SelectContent>
            {pages.map((p) => (
              <SelectItem key={p.slug} value={p.slug}>
                {p.title} <span className="text-muted-foreground text-xs ml-1">/{p.slug}</span>
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {/* ── Menu Navigasi ── */}
      <div className="space-y-3">
        <div>
          <Label className="text-sm font-semibold">Menu Navigasi</Label>
          <p className="text-xs text-muted-foreground mt-0.5">
            Seret untuk mengurutkan, geser ke kanan untuk menjadikannya submenu (maksimal dua tingkat). Tampil di header dan footer website.
          </p>
        </div>

        <NavMenuEditor slug={slug} items={menu} onChange={setMenu} />
        {menuError && <p className="text-sm text-destructive">{menuError}</p>}
      </div>

      <CanSave module="website"><Button onClick={handleSave} disabled={isPending} className="w-full max-w-sm">
        {isPending ? "Menyimpan..." : saved ? "✓ Tersimpan" : "Simpan Pengaturan Website"}
      </Button></CanSave>

      {/* ── Desain Header ── */}
      <div className="space-y-3 pt-2 border-t border-border">
        <div>
          <Label className="text-sm font-semibold">Desain Header</Label>
          <p className="text-xs text-muted-foreground mt-0.5">
            Tampilan header di website publik Anda.
          </p>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
          {HEADER_DESIGN_IDS.map((id) => (
            <DesignCard
              key={id}
              id={id}
              label={HEADER_DESIGN_LABELS[id]}
              description={HEADER_DESIGNS[id].description}
              selected={headerDesign === id}
              onSelect={setHeaderDesign}
            />
          ))}
        </div>
      </div>

      {/* ── Desain Footer ── */}
      <div className="space-y-3">
        <div>
          <Label className="text-sm font-semibold">Desain Footer</Label>
          <p className="text-xs text-muted-foreground mt-0.5">
            Tampilan footer di website publik Anda.
          </p>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {FOOTER_DESIGN_IDS.map((id) => (
            <DesignCard
              key={id}
              id={id}
              label={FOOTER_DESIGN_LABELS[id]}
              description={FOOTER_DESIGNS[id].description}
              selected={footerDesign === id}
              onSelect={setFooterDesign}
            />
          ))}
        </div>
      </div>

      <CanSave module="website"><Button onClick={handleDesignSave} disabled={isDesignPend} className="w-full max-w-sm">
        {isDesignPend ? "Menyimpan..." : designSaved ? "✓ Tersimpan" : "Simpan Desain"}
      </Button></CanSave>
    </div>
  );
}
