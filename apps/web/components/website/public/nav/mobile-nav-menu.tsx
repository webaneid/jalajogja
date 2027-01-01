"use client";

// Menu HP: akordeon. Nama membuka halaman, panah membuka submenu; item tanpa tautan membuka submenu.
import { useState } from "react";
import { ChevronDown } from "lucide-react";
import { buildNavTree, type NavMenu, type NavNode } from "@/lib/nav-menu";
import { cn } from "@/lib/utils";
import { NavLink } from "./nav-link";

type Icon = (item: NavNode) => React.ReactNode;

export function MobileNavMenu({ items, linkClassName, onNavigate, icon }: {
  items: NavMenu;
  icon?: Icon;          // hanya di tingkat atas
  linkClassName: string;
  onNavigate?: () => void;
}) {
  return <>{buildNavTree(items).map((node) => <Item key={node.id} node={node} depth={0} linkClassName={linkClassName} onNavigate={onNavigate} icon={icon} />)}</>;
}

function Item({ node, depth, linkClassName, onNavigate, icon }: {
  icon?: Icon;
  node: NavNode;
  depth: number;
  linkClassName: string;
  onNavigate?: () => void;
}) {
  const [open, setOpen] = useState(false);
  const label = <>{depth === 0 && icon?.(node)}{node.label}</>;
  const indent = depth ? { paddingLeft: `${depth}rem` } : undefined;

  if (!node.children.length) {
    return (
      <div style={indent}>
        <NavLink item={node} onClick={onNavigate} className={cn(linkClassName, "block")}>{label}</NavLink>
      </div>
    );
  }

  const chevron = <ChevronDown className={cn("h-4 w-4 shrink-0 transition-transform", open && "rotate-180")} />;
  return (
    <div>
      <div className="flex items-stretch" style={indent}>
        {node.href ? (
          <>
            <NavLink item={node} onClick={onNavigate} className={cn(linkClassName, "block flex-1")}>{label}</NavLink>
            <button type="button" aria-label={`Submenu ${node.label}`} aria-expanded={open} onClick={() => setOpen((v) => !v)} className="px-4 text-muted-foreground">
              {chevron}
            </button>
          </>
        ) : (
          <button type="button" aria-expanded={open} onClick={() => setOpen((v) => !v)} className={cn(linkClassName, "flex flex-1 items-center justify-between text-left")}>
            <span>{label}</span> <span className="px-4">{chevron}</span>
          </button>
        )}
      </div>
      {open && node.children.map((child) => <Item key={child.id} node={child} depth={depth + 1} linkClassName={linkClassName} onNavigate={onNavigate} />)}
    </div>
  );
}
