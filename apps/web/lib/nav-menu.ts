// ─── Nav Menu Types — dipakai admin settings + header/footer publik ───────────
// PENTING: file ini diimpor juga oleh client component. JANGAN pernah tambah import value dari "@jalajogja/db"
// di sini — itu menarik postgres client (Node-only) ke bundle client dan bikin build gagal.
// docs/arsitektur-menu-navigasi.md

/** Dua tingkat submenu: menu (0) → submenu (1) → sub-submenu (2). */
export const NAV_MAX_DEPTH = 2;
export const NAV_MAX_ITEMS = 50;
export const NAV_LABEL_MAX = 60;

export type NavItem = {
  id:        string;
  label:     string;
  href:      string;       // "" = tanpa tautan (hanya pembuka submenu)
  external?: boolean;      // buka di tab baru
  order:     number;
  parentId?: string;       // kosong = tingkat atas
};

export type NavMenu = NavItem[];
export type NavNode = NavItem & { children: NavNode[] };

export function resolveNavHref(item: NavItem): string {
  return item.href || "#";
}

export function createNavItem(): NavItem {
  return {
    id:    Math.random().toString(36).slice(2, 9),
    label: "",
    href:  "",
    order: 0,
  };
}

// Browser mengabaikan karakter kontrol di dalam URL, jadi dibuang dulu sebelum diperiksa.
const clean = (href: string) => href.replace(/[\u0000-\u001F\u007F]/g, "").trim();
const DANGEROUS = /^(javascript|data|vbscript|file):/i;

/** Alamat yang boleh disimpan, atau null. Domain tanpa skema diberi https://. */
export function normalizeNavHref(value: string): string | null {
  const v = clean(value);
  if (!v) return "";
  if (v.startsWith("//") || v.startsWith("/\\")) return null;
  if (v.startsWith("/") || v.startsWith("#")) return v;
  if (/^(https?:\/\/|mailto:|tel:)/i.test(v)) return v;
  if (/^[a-z0-9-]+(\.[a-z0-9-]+)+([/?#].*)?$/i.test(v)) return `https://${v}`;
  return null;
}

// Parse + migrasi dari DB (handle format lama berbasis type)
export function parseNavMenu(value: unknown, tenantSlug?: string): NavMenu {
  if (!Array.isArray(value)) return [];

  return (value as Record<string, unknown>[]).flatMap((item) => {
    if (!item || typeof item !== "object" || !item["id"] || !item["label"]) return [];

    const base = {
      id:       String(item["id"]),
      label:    String(item["label"]),
      external: Boolean(item["external"] ?? false),
      order:    Number(item["order"] ?? 0),
      ...(typeof item["parentId"] === "string" && item["parentId"] ? { parentId: item["parentId"] } : {}),
    };

    let href = typeof item["href"] === "string" ? clean(item["href"]) : "";
    if (!href && item["type"]) {
      // Format lama: punya type → resolve ke href
      const slug = tenantSlug ?? "";
      switch (item["type"]) {
        case "page":   href = `/${slug}/${String(item["pageSlug"] ?? "")}`; break;
        case "post":   href = `/${slug}/post`;     break;
        case "event":  href = `/${slug}/agenda`;   break;
        case "toko":   href = `/${slug}/produk`;   break;
        case "donasi": href = `/${slug}/campaign`; break;
      }
    }
    // Data lama disimpan tanpa pemeriksaan — skema berbahaya dimatikan saat dibaca
    return [{ ...base, href: DANGEROUS.test(href) ? "" : href }];
  });
}

/** Susun pohon. Induk yang hilang atau terlalu dalam → item naik ke tingkat atas (tidak pernah hilang). */
export function buildNavTree(items: NavMenu): NavNode[] {
  const roots: NavNode[] = [];
  const seen = new Map<string, { node: NavNode; depth: number }>();
  for (const item of items) {
    const node: NavNode = { ...item, children: [] };
    const parent = item.parentId ? seen.get(item.parentId) : undefined;
    const fits = parent && parent.depth < NAV_MAX_DEPTH;
    (fits ? parent.node.children : roots).push(node);
    seen.set(node.id, { node, depth: fits ? parent.depth + 1 : 0 });
  }
  return roots;
}

export function flattenNav(nodes: NavNode[]): NavMenu {
  return nodes.flatMap(({ children, ...item }) => [item, ...flattenNav(children)]);
}

/** Pemeriksaan server sebelum simpan — kiriman browser tidak dipercaya. */
export function sanitizeNavMenu(input: unknown): { menu: NavMenu } | { error: string } {
  if (!Array.isArray(input)) return { error: "Menu tidak valid." };
  if (input.length > NAV_MAX_ITEMS) return { error: `Maksimal ${NAV_MAX_ITEMS} item menu.` };

  const menu: NavMenu = [];
  const depth = new Map<string, number>();
  for (const [index, raw] of input.entries()) {
    const item = (raw ?? {}) as Record<string, unknown>;
    const id = typeof item.id === "string" ? item.id.slice(0, 40) : "";
    const label = typeof item.label === "string" ? item.label.trim() : "";
    const name = label || `nomor ${index + 1}`;
    if (!id || depth.has(id)) return { error: `Item menu "${name}" tidak valid.` };
    if (!label) return { error: `Item menu nomor ${index + 1} belum punya label.` };
    if (label.length > NAV_LABEL_MAX) return { error: `Label "${label.slice(0, 20)}…" lebih dari ${NAV_LABEL_MAX} karakter.` };

    const href = normalizeNavHref(typeof item.href === "string" ? item.href : "");
    if (href !== null && href.length > 2000) return { error: `Tautan "${name}" terlalu panjang.` };
    if (href === null) return { error: `Tautan "${name}" tidak bisa dipakai. Pakai alamat berawalan / atau https://.` };

    const parentId = typeof item.parentId === "string" && item.parentId ? item.parentId : undefined;
    const level = parentId ? (depth.get(parentId) ?? NaN) + 1 : 0;
    if (!(level <= NAV_MAX_DEPTH)) return { error: `Susunan submenu "${name}" tidak valid.` };

    depth.set(id, level);
    menu.push({ id, label, href, external: item.external === true, order: index, ...(parentId ? { parentId } : {}) });
  }

  const parents = new Set(menu.map((m) => m.parentId));
  const dead = menu.find((m) => !m.href && !parents.has(m.id));
  if (dead) return { error: `"${dead.label}" belum punya tautan. Hanya item yang punya submenu boleh tanpa tautan.` };
  return { menu };
}
