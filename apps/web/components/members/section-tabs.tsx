"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

/** Tab di dalam satu bagian modul Anggota (Sinergi, Pengaturan). Path pertama = halaman utama. */
export function SectionTabs({ tabs }: { tabs: { label: string; href: string }[] }) {
  const pathname = usePathname();
  const rootHref = tabs[0]?.href;

  return (
    <nav className="flex gap-1 overflow-x-auto border-b border-border px-4 pt-3">
      {tabs.map(({ label, href }) => {
        const isActive = href === rootHref ? pathname === href : pathname === href || pathname.startsWith(`${href}/`);
        return (
          <Link
            key={href}
            href={href}
            className={cn(
              "-mb-px whitespace-nowrap border-b-2 px-3 py-2 text-sm transition-colors",
              isActive
                ? "border-primary font-medium text-foreground"
                : "border-transparent text-muted-foreground hover:text-foreground",
            )}
          >
            {label}
          </Link>
        );
      })}
    </nav>
  );
}
