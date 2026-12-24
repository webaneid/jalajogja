"use client";

import { useState, useTransition } from "react";
import {
  DndContext,
  closestCenter,
  PointerSensor,
  KeyboardSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
  arrayMove,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { Button }   from "@/components/ui/button";
import { Input }    from "@/components/ui/input";
import { Label }    from "@/components/ui/label";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { GripVertical, PlusIcon, Trash2, Check } from "lucide-react";
import {
  type NavItem,
  type NavMenu,
  createNavItem,
} from "@/lib/nav-menu";
import { PublicLinkPicker } from "@/components/ui/public-link-picker";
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

// ── Nav Item Row ──────────────────────────────────────────────────────────────

function NavItemRow({
  item,
  slug,
  onUpdate,
  onDelete,
}: {
  item:     NavItem;
  slug:     string;
  onUpdate: (item: NavItem) => void;
  onDelete: () => void;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } =
    useSortable({ id: item.id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
  };

  const u = (patch: Partial<NavItem>) => onUpdate({ ...item, ...patch });

  return (
    <div ref={setNodeRef} style={style} className="border rounded-lg p-3 bg-white space-y-2">
      <div className="flex items-center gap-2">
        <button
          type="button"
          className="text-muted-foreground cursor-grab active:cursor-grabbing touch-none"
          {...attributes}
          {...listeners}
        >
          <GripVertical className="h-4 w-4" />
        </button>

        <Input
          value={item.label}
          onChange={(e) => u({ label: e.target.value })}
          placeholder="Label menu"
          className="h-8 text-xs flex-1"
        />

        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="h-8 w-8 text-destructive shrink-0"
          onClick={onDelete}
        >
          <Trash2 className="h-3.5 w-3.5" />
        </Button>
      </div>

      <div className="pl-6 space-y-1.5">
        <PublicLinkPicker
          slug={slug}
          value={item.href}
          onChange={(url) => u({ href: url })}
          placeholder="Pilih halaman atau ketik URL..."
          className="text-xs"
        />
        <div className="flex items-center gap-2">
          <Switch
            checked={item.external ?? false}
            onCheckedChange={(v: boolean) => u({ external: v })}
          />
          <span className="text-xs text-muted-foreground">Buka di tab baru</span>
        </div>
      </div>
    </div>
  );
}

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
  const [menu,         setMenu]         = useState<NavMenu>(initialMenu);
  const [homePage,     setHomePage]     = useState(initialHome);
  const [headerDesign, setHeaderDesign] = useState<HeaderDesignId>(initialHeaderDesign);
  const [footerDesign, setFooterDesign] = useState<FooterDesignId>(initialFooterDesign);

  const [isPending,     start]     = useTransition();
  const [isDesignPend,  startDes]  = useTransition();
  const [saved,         setSaved]  = useState(false);
  const [designSaved,   setDesSaved] = useState(false);

  const sensors = useSensors(
    useSensor(PointerSensor),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  function handleDragEnd(event: DragEndEvent) {
    const { active, over } = event;
    if (over && active.id !== over.id) {
      const oldIdx = menu.findIndex((i) => i.id === active.id);
      const newIdx = menu.findIndex((i) => i.id === over.id);
      setMenu(arrayMove(menu, oldIdx, newIdx));
    }
  }

  function addItem() {
    setMenu((prev) => [...prev, { ...createNavItem(), order: prev.length }]);
  }

  function updateItem(id: string, item: NavItem) {
    setMenu((prev) => prev.map((i) => (i.id === id ? item : i)));
  }

  function deleteItem(id: string) {
    setMenu((prev) => prev.filter((i) => i.id !== id));
  }

  function handleSave() {
    start(async () => {
      const ordered = menu.map((item, idx) => ({ ...item, order: idx }));
      const res = await saveWebsiteSettingsAction(slug, {
        homepageSlug: homePage,
        navMenu:      ordered,
      });
      if (res.success) {
        setSaved(true);
        setTimeout(() => setSaved(false), 2500);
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
            Drag untuk atur urutan. Tampil di header website publik.
          </p>
        </div>

        <DndContext
          id="nav-menu-dnd"
          sensors={sensors}
          collisionDetection={closestCenter}
          onDragEnd={handleDragEnd}
        >
          <SortableContext
            items={menu.map((i) => i.id)}
            strategy={verticalListSortingStrategy}
          >
            <div className="space-y-2">
              {menu.map((item) => (
                <NavItemRow
                  key={item.id}
                  item={item}
                  slug={slug}
                  onUpdate={(updated) => updateItem(item.id, updated)}
                  onDelete={() => deleteItem(item.id)}
                />
              ))}
            </div>
          </SortableContext>
        </DndContext>

        {menu.length === 0 && (
          <div className="border-2 border-dashed rounded-xl py-8 text-center text-sm text-muted-foreground">
            Belum ada item menu.
          </div>
        )}

        <Button
          type="button"
          variant="outline"
          size="sm"
          className="w-full gap-1.5"
          onClick={addItem}
        >
          <PlusIcon className="h-3.5 w-3.5" />
          Tambah Item Menu
        </Button>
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
