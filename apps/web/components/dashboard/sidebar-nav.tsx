"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  Users,
  UserCog,
  UserCircle,
  Image,
  Globe,
  Mail,
  Wallet,
  HeartHandshake,
  CalendarDays,
  FolderOpen,
  ShoppingBag,
  Settings,
  Network, MapPin, Send,
  Megaphone, BookOpenCheck, ClipboardList, NotebookPen
} from "lucide-react";
import { canAccess, type Module, type TenantUserForPermission } from "@/lib/permissions";

type NavItem = {
  label:  string;
  icon:   React.ElementType;
  path:   string;
  module: Module | null; // null = selalu tampil
  /** true = hanya tampil untuk tenant tipe "pusat" (IKPM Pusat), terlepas role/module */
  pusatOnly?: boolean;
  notPusat?:  boolean;
  /** true = hanya organisasi resmi (cabang/forum) */
  reportOnly?: boolean;
  /** true = tampil bila punya akses Program Kerja (ADR-0013), bukan lewat matriks modul */
  programOnly?: boolean;
};

const NAV_ITEMS: NavItem[] = [
  { label: "Dashboard",       icon: LayoutDashboard, path: "dashboard",        module: null       },
  { label: "Kirim ke Organisasi", icon: Send,        path: "notifikasi/kirim", module: null, pusatOnly: true },
  { label: "Ringkasan Tenant", icon: Network,         path: "ringkasan-tenant", module: null, pusatOnly: true },
  { label: "Laporan Tahunan", icon: BookOpenCheck,   path: "laporan-diterima", module: "laporan", pusatOnly: true },
  { label: "Anggota",    icon: Users,           path: "members",    module: "anggota"  },
  { label: "PC IKPM",    icon: MapPin,          path: "pc-ikpm",    module: "anggota", pusatOnly: true },
  { label: "Pengurus",   icon: UserCog,         path: "pengurus",   module: "pengurus" },
  { label: "Akun",       icon: UserCircle,      path: "accounts",   module: "anggota", notPusat: true },
  { label: "Media",      icon: Image,           path: "media",      module: "media"    },
  { label: "Website",    icon: Globe,           path: "website",    module: "website"  },
  { label: "Pengumuman", icon: Megaphone,       path: "pengumuman", module: "pengumuman" },
  { label: "Surat",      icon: Mail,            path: "letters",    module: "surat"    },
  { label: "Notulensi",  icon: NotebookPen,     path: "notulensi",  module: "notulensi" },
  { label: "Keuangan",   icon: Wallet,          path: "finance",    module: "keuangan" },
  { label: "Donasi",     icon: HeartHandshake,  path: "donasi",     module: "donasi"   },
  { label: "Event",      icon: CalendarDays,    path: "event",      module: "event"    },
  { label: "Program Kerja", icon: ClipboardList, path: "program-kerja",   module: null, programOnly: true },
  { label: "Laporan Tahunan", icon: BookOpenCheck, path: "laporan",       module: "laporan", reportOnly: true },
  { label: "Dokumen",    icon: FolderOpen,      path: "dokumen",    module: "dokumen"  },
  { label: "Toko",       icon: ShoppingBag,     path: "toko",       module: "toko"     },
  { label: "Pengaturan", icon: Settings,        path: "settings",   module: null       },
];

export function SidebarNav({
  slug,
  tenantUser,
  isPusatTenant,
  hasReport,
  hasPrograms,
  programCount,
}: {
  slug:          string;
  tenantUser:    TenantUserForPermission;
  isPusatTenant: boolean;
  hasReport:     boolean;
  hasPrograms:   boolean;
  programCount:  number;
}) {
  const pathname = usePathname();

  const visibleItems = NAV_ITEMS.filter((item) => {
    // Menu khusus IKPM Pusat — dicek DULUAN, independen dari module permission apa pun.
    if (item.pusatOnly) return isPusatTenant && (!item.module || canAccess(tenantUser, item.module, "read"));
    if (item.notPusat && isPusatTenant) return false;
    if (item.reportOnly && !hasReport) return false;
    if (item.programOnly) return hasPrograms;
    if (!item.module) return true;
    // Surat: level minimum "own" (bisa akses module dengan akses sendiri)
    if (item.module === "surat" || item.module === "pengumuman" || item.module === "notulensi") return canAccess(tenantUser, item.module, "own");
    // Modul lain: minimum "read"
    return canAccess(tenantUser, item.module, "read");
  });

  return (
    <nav className="flex flex-col gap-0.5 px-3">
      {visibleItems.map(({ label, icon: Icon, path }) => {
        const href = `/app/${slug}/${path}`;
        const isActive = pathname === href || pathname.startsWith(`${href}/`);

        return (
          <Link
            key={path}
            href={href}
            className={`flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors
              ${isActive
                ? "bg-primary text-primary-foreground"
                : "text-muted-foreground hover:bg-accent hover:text-accent-foreground"
              }`}
          >
            <Icon className="h-4 w-4 shrink-0" />
            {label}
            {path === "program-kerja" && programCount > 0 && (
              <span className="ml-auto rounded-full bg-amber-500 px-1.5 text-xs font-semibold text-white">{programCount}</span>
            )}
          </Link>
        );
      })}
    </nav>
  );
}
