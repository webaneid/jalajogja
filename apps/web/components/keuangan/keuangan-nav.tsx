"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import {
  LayoutDashboard,
  ArrowDownCircle,
  ArrowUpCircle,
  BookOpen,
  Landmark,
  BarChart2,
  Receipt,
} from "lucide-react";

const NAV_ITEMS = [
  { label: "Dashboard",   icon: LayoutDashboard,  path: ""            },
  { label: "Billing",     icon: Receipt,          path: "/billing"    },
  { label: "Pemasukan",   icon: ArrowDownCircle,  path: "/pemasukan"  },
  { label: "Pengeluaran", icon: ArrowUpCircle,    path: "/pengeluaran"},
  { label: "Jurnal",      icon: BookOpen,         path: "/jurnal"     },
  { label: "Akun",        icon: Landmark,         path: "/akun"       },
  { label: "Laporan",     icon: BarChart2,        path: "/laporan"    },
] as const;

export function KeuanganNav({ slug }: { slug: string }) {
  const pathname = usePathname();
  const base = `/app/${slug}/finance`;

  return (
    <nav className="md:w-48 md:shrink-0 border-b md:border-b-0 md:border-r border-border bg-muted/20 py-2 md:py-4 overflow-x-auto md:overflow-visible">
      <p className="hidden md:block px-4 pb-3 text-xs font-semibold text-muted-foreground uppercase tracking-wide">
        Keuangan
      </p>
      <ul className="flex flex-row md:flex-col gap-1 md:gap-0.5 px-3 md:px-2">
        {NAV_ITEMS.map(({ label, icon: Icon, path }) => {
          const href = `${base}${path}`;
          const isActive =
            path === ""
              ? pathname === base
              : pathname.startsWith(href);

          return (
            <li key={label} className="shrink-0">
              <Link
                href={href}
                className={cn(
                  "flex items-center gap-2.5 whitespace-nowrap rounded-md px-3 py-2 text-sm transition-colors",
                  isActive
                    ? "bg-background text-foreground font-medium shadow-sm border border-border"
                    : "text-muted-foreground hover:text-foreground hover:bg-background/60"
                )}
              >
                <Icon className="h-4 w-4" />
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
