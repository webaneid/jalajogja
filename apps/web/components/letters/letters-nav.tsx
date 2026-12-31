"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const navItems = [
  { label: "Surat Keluar",  path: "keluar"      },
  { label: "Surat Masuk",   path: "masuk"       },
  { label: "Nota Dinas",    path: "nota"        },
  { label: "Rekap",         path: "rekap"       },
  { label: "Kontak",        path: "kontak"      },
  { label: "Template",      path: "template"    },
  { label: "Pengaturan",    path: "pengaturan"  },
];

export function LettersNav({ slug }: { slug: string }) {
  const pathname = usePathname();

  return (
    <aside className="border-b border-border md:min-h-screen md:w-48 md:shrink-0 md:border-b-0 md:border-r">
      <div className="hidden p-4 border-b border-border md:block">
        <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Surat</p>
      </div>
      <nav className="flex flex-row gap-1 overflow-x-auto p-2 md:flex-col md:gap-0.5 md:overflow-visible">
        {navItems.map(({ label, path }) => {
          const href = `/app/${slug}/letters/${path}`;
          const isActive = pathname === href || pathname.startsWith(`${href}/`);

          return (
            <Link
              key={path}
              href={href}
              className={`shrink-0 whitespace-nowrap rounded-md px-3 py-2 text-sm font-medium transition-colors
                ${isActive
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground hover:bg-accent hover:text-accent-foreground"
                }`}
            >
              {label}
            </Link>
          );
        })}
      </nav>
    </aside>
  );
}
