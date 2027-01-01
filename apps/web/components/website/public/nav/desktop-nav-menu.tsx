"use client";

// Baris menu layar lebar dengan dropdown. Gaya tautan diberikan tiap header lewat `linkClassName`, jadi menu tanpa
// submenu tampil persis seperti sebelumnya. docs/arsitektur-menu-navigasi.md § 4
import { useEffect, useRef, useState } from "react";
import { ChevronDown } from "lucide-react";
import { buildNavTree, type NavMenu, type NavNode } from "@/lib/nav-menu";
import { cn } from "@/lib/utils";
import { NavLink } from "./nav-link";

export function DesktopNavMenu({ items, className, linkClassName }: {
  items: NavMenu;
  className: string;
  linkClassName: string;
}) {
  return (
    <nav className={className}>
      {buildNavTree(items).map((node) =>
        node.children.length
          ? <Dropdown key={node.id} node={node} linkClassName={linkClassName} />
          : <NavLink key={node.id} item={node} className={linkClassName}>{node.label}</NavLink>)}
    </nav>
  );
}

function Dropdown({ node, linkClassName }: { node: NavNode; linkClassName: string }) {
  const [open, setOpen] = useState(false);
  const [alignRight, setAlignRight] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const rect = ref.current?.getBoundingClientRect();
    if (rect) setAlignRight(rect.left + 240 > window.innerWidth);
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    const onDown = (e: Event) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onDown);
    return () => { document.removeEventListener("keydown", onKey); document.removeEventListener("pointerdown", onDown); };
  }, [open]);

  const chevron = <ChevronDown className={cn("inline h-3.5 w-3.5 transition-transform", open && "rotate-180")} />;

  return (
    <div
      ref={ref}
      className="relative flex items-center"
      onPointerEnter={(e) => { if (e.pointerType === "mouse") setOpen(true); }}
      onPointerLeave={(e) => { if (e.pointerType === "mouse") setOpen(false); }}
      onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false); }}
    >
      {node.href ? (
        <>
          <NavLink item={node} className={cn(linkClassName, "pr-1")}>{node.label}</NavLink>
          <button type="button" aria-label={`Submenu ${node.label}`} aria-expanded={open} onClick={() => setOpen((v) => !v)} className="flex items-center self-stretch pl-0.5 pr-2 text-muted-foreground">
            {chevron}
          </button>
        </>
      ) : (
        // Tetap terbuka saat diklik dengan mouse (hover sudah membukanya); sentuh/keyboard = buka-tutup
        <button type="button" aria-expanded={open} onClick={(e) => setOpen((v) => (e.detail && matchMedia("(hover: hover)").matches ? true : !v))} className={cn(linkClassName, "inline-flex items-center gap-1")}>
          {node.label} {chevron}
        </button>
      )}

      {open && (
        <div className={cn("absolute top-full z-50 pt-2", alignRight ? "right-0" : "left-0")}>
          <div className="min-w-56 max-w-72 rounded-lg border border-border bg-background py-1 shadow-lg">
            <Panel nodes={node.children} depth={0} />
          </div>
        </div>
      )}
    </div>
  );
}

function Panel({ nodes, depth }: { nodes: NavNode[]; depth: number }) {
  const cls = cn(
    "block px-4 py-2 text-sm font-medium text-foreground no-underline whitespace-normal",
    depth > 0 && "pl-8 font-normal text-muted-foreground",
  );
  return (
    <>
      {nodes.map((node) => (
        <div key={node.id}>
          {node.href
            ? <NavLink item={node} className={cn(cls, "hover:bg-muted/60 hover:text-primary transition-colors")}>{node.label}</NavLink>
            : <span className={cls}>{node.label}</span>}
          {node.children.length > 0 && <Panel nodes={node.children} depth={depth + 1} />}
        </div>
      ))}
    </>
  );
}
