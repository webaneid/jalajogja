"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { LayoutDashboard, Users, UserRoundSearch, Handshake, Settings2 } from "lucide-react";
import { cn } from "@/lib/utils";

const NAV_ITEMS = [
  { label: "Dashboard",       icon: LayoutDashboard, path: "/dashboard" },
  { label: "Data Anggota",    icon: Users,           path: ""           },
  { label: "Anggota Pending", icon: UserRoundSearch, path: "/pending"   },
  { label: "Sinergi",         icon: Handshake,       path: "/sinergi"   },
  { label: "Pengaturan",      icon: Settings2,       path: "/pengaturan" },
] as const;

// Pola sama dengan components/toko/toko-nav.tsx
export function AnggotaNav({ slug, pendingCount }: { slug: string; pendingCount: number }) {
  const pathname = usePathname();
  const base = `/app/${slug}/members`;

  return (
    <nav className="md:w-48 md:shrink-0 border-b md:border-b-0 md:border-r border-border bg-muted/20 py-2 md:py-4 overflow-x-auto md:overflow-visible">
      <p className="hidden md:block px-4 pb-3 text-xs font-semibold text-muted-foreground uppercase tracking-wide">
        Anggota
      </p>
      <ul className="flex flex-row md:flex-col gap-1 md:gap-0.5 px-3 md:px-2">
        {NAV_ITEMS.map(({ label, icon: Icon, path }) => {
          // "Data Anggota" juga aktif di detail/tambah/edit/import
          const isActive = path
            ? pathname.startsWith(`${base}${path}`)
            : !["/dashboard", "/pending", "/sinergi", "/pengaturan"].some((p) => pathname.startsWith(`${base}${p}`));
          return (
            <li key={label} className="shrink-0">
              <Link
                href={`${base}${path}`}
                className={cn(
                  "flex items-center gap-2.5 rounded-md px-3 py-2 text-sm whitespace-nowrap transition-colors",
                  isActive
                    ? "bg-background text-foreground font-medium shadow-sm border border-border"
                    : "text-muted-foreground hover:text-foreground hover:bg-background/60"
                )}
              >
                <Icon className="h-4 w-4" />
                {label}
                {path === "/pending" && pendingCount > 0 && (
                  <span className="ml-auto rounded-full bg-primary px-1.5 text-[10px] font-semibold leading-4 text-primary-foreground">{pendingCount}</span>
                )}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
