// URL daftar Data Anggota — satu pembentuk untuk chip filter, toggle, dan pagination.

export type MembersFilter = {
  q?: string; status?: string; unclaimed?: boolean; incomplete?: boolean; page?: number; org?: string; pc?: string;
};

export function membersHref(slug: string, f: MembersFilter): string {
  const p = new URLSearchParams();
  if (f.org) p.set("org", f.org);
  if (f.pc) p.set("pc", f.pc);
  if (f.status) p.set("status", f.status);
  if (f.q) p.set("q", f.q);
  if (f.unclaimed) p.set("unclaimed", "1");
  if (f.incomplete) p.set("incomplete", "1");
  if (f.page && f.page > 1) p.set("page", String(f.page));
  const qs = p.toString();
  return `/app/${slug}/members${qs ? `?${qs}` : ""}`;
}

/** Nomor halaman dari URL; isian ngawur → 1, dibatasi supaya offset tetap angka wajar. */
export function parsePage(value: string | undefined): number {
  if (!value || !/^\d+$/.test(value)) return 1;
  return Math.min(Math.max(Number(value), 1), 100_000);
}
