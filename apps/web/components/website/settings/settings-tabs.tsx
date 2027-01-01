"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { BarChart3, LayoutTemplate, Menu, PanelRight, Search } from "lucide-react";
import { cn } from "@/lib/utils";

const TABS = [
  { label: "Tampilan",  icon: LayoutTemplate, path: "" },
  { label: "Menu",      icon: Menu,           path: "/menu" },
  { label: "Sidebar",   icon: PanelRight,     path: "/sidebar" },
  { label: "SEO",       icon: Search,         path: "/seo",       ownerOnly: true },
  { label: "Pelacakan", icon: BarChart3,      path: "/pelacakan", ownerOnly: true },
];

export function WebsiteSettingsTabs({ slug, owner }: { slug: string; owner: boolean }) {
  const pathname = usePathname();
  const base = `/app/${slug}/website/pengaturan`;
  return (
    <nav className="flex gap-1 overflow-x-auto border-b border-border">
      {TABS.filter((t) => owner || !t.ownerOnly).map(({ label, icon: Icon, path }) => {
        const active = pathname === `${base}${path}`;
        return (
          <Link key={label} href={`${base}${path}`} aria-current={active ? "page" : undefined}
            className={cn("flex items-center gap-2 whitespace-nowrap border-b-2 px-3 py-2.5 text-sm transition-colors",
              active ? "border-foreground font-medium text-foreground" : "border-transparent text-muted-foreground hover:text-foreground")}>
            <Icon className="h-4 w-4" />
            {label}
          </Link>
        );
      })}
    </nav>
  );
}
