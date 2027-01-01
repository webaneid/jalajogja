"use client";

// Penyusun menu seperti WordPress: seret naik/turun, geser kanan = submenu (docs/arsitektur-menu-navigasi.md § 3).
import { useState } from "react";
import {
  DndContext, KeyboardSensor, PointerSensor, useSensor, useSensors,
  type CollisionDetection, type DragEndEvent, type DragMoveEvent, type DragStartEvent,
} from "@dnd-kit/core";
import { SortableContext, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import {
  ArrowDown, ArrowUp, ChevronDown, CornerDownRight, CornerUpLeft, GripVertical, PlusIcon, Trash2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { PublicLinkPicker } from "@/components/ui/public-link-picker";
import { NAV_LABEL_MAX, NAV_MAX_ITEMS, createNavItem } from "@/lib/nav-menu";
import {
  canIndent, indent, moveItem, moveSibling, outdent, removeItem, subtreeEnd, type EditorItem,
} from "@/lib/nav-menu-editor";

const INDENT = 28; // px per tingkat

// Sasaran jatuh dipilih dari posisi naik-turun saja — geser mendatar dipakai untuk tingkat, jadi tidak boleh
// membuat sasarannya melompat ke baris tetangga.
const closestRow: CollisionDetection = ({ collisionRect, droppableContainers, droppableRects }) => {
  const y = collisionRect.top + collisionRect.height / 2;
  return droppableContainers
    .flatMap((container) => {
      const rect = droppableRects.get(container.id);
      return rect ? [{ id: container.id, data: { droppableContainer: container, value: Math.abs(rect.top + rect.height / 2 - y) } }] : [];
    })
    .sort((a, b) => a.data.value - b.data.value);
};

export function NavMenuEditor({ slug, items, onChange }: {
  slug: string;
  items: EditorItem[];
  onChange: (items: EditorItem[]) => void;
}) {
  const [openId, setOpenId] = useState<string | null>(null);
  const [drag, setDrag] = useState<{ id: string; overId: string; dx: number } | null>(null);
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  // Selama diseret, anak-anaknya disembunyikan (ikut terbawa induknya)
  const dragAt = drag ? items.findIndex((x) => x.id === drag.id) : -1;
  const hidden = new Set(dragAt >= 0 ? items.slice(dragAt + 1, subtreeEnd(items, dragAt)).map((x) => x.id) : []);
  const visible = items.filter((x) => !hidden.has(x.id));
  const wanted = (dx: number) => (items[dragAt]?.depth ?? 0) + Math.round(dx / INDENT);
  const ghostDepth = drag && dragAt >= 0 ? moveItem(items, drag.id, drag.overId, wanted(drag.dx)).depth : 0;

  function handleEnd({ active, over, delta }: DragEndEvent) {
    setDrag(null);
    if (!over) return;
    const from = items.findIndex((x) => x.id === active.id);
    onChange(moveItem(items, String(active.id), String(over.id), items[from]!.depth + Math.round(delta.x / INDENT)).items);
  }

  function addItem() {
    const item = createNavItem();
    onChange([...items, { ...item, depth: 0 }]);
    setOpenId(item.id);
  }

  return (
    <div className="space-y-3">
      <DndContext
        id="nav-menu-dnd"
        sensors={sensors}
        collisionDetection={closestRow}
        onDragStart={({ active }: DragStartEvent) => setDrag({ id: String(active.id), overId: String(active.id), dx: 0 })}
        onDragMove={({ active, over, delta }: DragMoveEvent) =>
          setDrag({ id: String(active.id), overId: String(over?.id ?? active.id), dx: delta.x })}
        onDragCancel={() => setDrag(null)}
        onDragEnd={handleEnd}
      >
        <SortableContext items={visible.map((i) => i.id)} strategy={verticalListSortingStrategy}>
          <div className="space-y-2">
            {visible.map((item) => {
              const i = items.findIndex((x) => x.id === item.id);
              return (
                <Row
                  key={item.id}
                  item={item}
                  slug={slug}
                  depth={drag?.id === item.id ? ghostDepth : item.depth}
                  open={openId === item.id && !drag}
                  onToggle={() => setOpenId(openId === item.id ? null : item.id)}
                  onUpdate={(patch) => onChange(items.map((x) => (x.id === item.id ? { ...x, ...patch } : x)))}
                  onDelete={() => onChange(removeItem(items, i))}
                  onUp={() => onChange(moveSibling(items, i, -1))}
                  onDown={() => onChange(moveSibling(items, i, 1))}
                  onIndent={canIndent(items, i) ? () => onChange(indent(items, i)) : undefined}
                  onOutdent={item.depth > 0 ? () => onChange(outdent(items, i)) : undefined}
                  childCount={subtreeEnd(items, i) - i - 1}
                />
              );
            })}
          </div>
        </SortableContext>
      </DndContext>

      {items.length === 0 && (
        <div className="border-2 border-dashed rounded-xl py-8 text-center text-sm text-muted-foreground">
          Belum ada item menu.
        </div>
      )}

      <Button type="button" variant="outline" size="sm" className="w-full gap-1.5" onClick={addItem} disabled={items.length >= NAV_MAX_ITEMS}>
        <PlusIcon className="h-3.5 w-3.5" />
        Tambah Item Menu
      </Button>
    </div>
  );
}

function Row({ item, slug, depth, open, childCount, onToggle, onUpdate, onDelete, onUp, onDown, onIndent, onOutdent }: {
  item: EditorItem;
  slug: string;
  depth: number;
  open: boolean;
  childCount: number;
  onToggle: () => void;
  onUpdate: (patch: Partial<EditorItem>) => void;
  onDelete: () => void;
  onUp: () => void;
  onDown: () => void;
  onIndent?: () => void;
  onOutdent?: () => void;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: item.id });
  const style = {
    // Hanya gerak vertikal; posisi mendatar diwakili menjoroknya baris
    transform: CSS.Translate.toString(transform && { ...transform, x: 0 }),
    transition,
    opacity: isDragging ? 0.6 : 1,
    // Jorokan pakai padding: tepi baris yang diukur dnd-kit tidak bergeser, jadi jarak geser tetap utuh
    paddingLeft: depth * INDENT,
  };

  return (
    <div ref={setNodeRef} style={style}>
    <div className={`border rounded-lg bg-white ${isDragging ? "border-primary border-dashed" : "border-border"}`}>
      <div className="flex items-center gap-2 p-2">
        <button
          type="button"
          aria-label={`Seret ${item.label || "item"}`}
          className="text-muted-foreground cursor-grab active:cursor-grabbing touch-none p-1"
          {...attributes}
          {...listeners}
        >
          <GripVertical className="h-4 w-4" />
        </button>
        <button type="button" onClick={onToggle} className="flex-1 min-w-0 text-left" aria-expanded={open}>
          <span className="block text-sm font-medium truncate">{item.label || "(tanpa label)"}</span>
          <span className="block text-xs text-muted-foreground truncate">
            {item.href || (childCount ? "Tanpa tautan — pembuka submenu" : "Belum ada tautan")}
          </span>
        </button>
        <button type="button" onClick={onToggle} aria-label="Ubah" className="p-1 text-muted-foreground">
          <ChevronDown className={`h-4 w-4 transition-transform ${open ? "rotate-180" : ""}`} />
        </button>
      </div>

      {open && (
        <div className="border-t border-border p-3 space-y-2">
          <Input
            value={item.label}
            maxLength={NAV_LABEL_MAX}
            onChange={(e) => onUpdate({ label: e.target.value })}
            placeholder="Label menu"
            className="h-8 text-xs"
          />
          <PublicLinkPicker
            slug={slug}
            value={item.href}
            onChange={(url) => onUpdate({ href: url })}
            placeholder="Pilih halaman atau ketik URL..."
            className="text-xs"
          />
          <div className="flex items-center gap-2">
            <Switch checked={item.external ?? false} onCheckedChange={(v: boolean) => onUpdate({ external: v })} />
            <span className="text-xs text-muted-foreground">Buka di tab baru</span>
          </div>
          <div className="flex flex-wrap gap-1 pt-1">
            <Action icon={ArrowUp} label="Naik" onClick={onUp} />
            <Action icon={ArrowDown} label="Turun" onClick={onDown} />
            <Action icon={CornerDownRight} label="Jadikan submenu" onClick={onIndent} />
            <Action icon={CornerUpLeft} label="Keluarkan" onClick={onOutdent} />
            <Button type="button" variant="ghost" size="sm" className="h-7 text-xs text-destructive ml-auto gap-1" onClick={onDelete}>
              <Trash2 className="h-3.5 w-3.5" /> Hapus
            </Button>
          </div>
        </div>
      )}
    </div>
    </div>
  );
}

function Action({ icon: Icon, label, onClick }: { icon: typeof ArrowUp; label: string; onClick?: () => void }) {
  return (
    <Button type="button" variant="outline" size="sm" className="h-7 text-xs gap-1" onClick={onClick} disabled={!onClick}>
      <Icon className="h-3.5 w-3.5" /> {label}
    </Button>
  );
}
