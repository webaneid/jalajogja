// ─── Types ────────────────────────────────────────────────────────────────────

export type Module =
  | "website"   // Posts, pages, kategori, tag
  | "surat"     // Surat keluar, masuk, nota, template, kontak
  | "keuangan"  // Jurnal, akun, pemasukan, pengeluaran, laporan
  | "toko"      // Produk, pesanan, kategori produk
  | "donasi"    // Campaign, transaksi, kategori donasi
  | "event"     // Event, tiket, pendaftaran, check-in
  | "dokumen"   // Dokumen, kategori dokumen
  | "anggota"   // Data anggota, kontak, pendidikan, usaha
  | "media"     // Upload, hapus, metadata
  | "pengurus"  // Officer, divisi
  | "laporan"   // Laporan Tahunan: kegiatan, rapat, laporan
  | "pengumuman"  // Pengumuman + lonceng ("own" = buat & kelola milik sendiri)
  | "notulensi";  // Notulen rapat

export type Level = "full" | "edit" | "read" | "own" | "none";

// Urutan hierarki linear
// "own" adalah special case — tidak masuk hierarki linear
const LEVEL_ORDER: Record<Exclude<Level, "own">, number> = {
  full: 3,
  edit: 2,
  read: 1,
  none: 0,
};

export type TenantUserForPermission = {
  role: string;
  customRole?: { permissions: unknown } | null;
  /** Modul yang di organisasi ini hanya boleh dilihat, apa pun perannya. */
  readOnly?: readonly Module[];
};

// ─── Permission Matrix (System Roles) ────────────────────────────────────────
//
// Levels:
//   full  = edit + HAPUS
//   edit  = lihat, tambah, ubah, publish, konfirmasi — TANPA hapus (dipakai peran kustom)
//   read  = view list + detail saja, tidak bisa create/edit/delete
//   own   = special: buat sendiri + lihat/edit milik sendiri
//           Untuk surat: buat + lihat (surat yang dibuat sendiri
//           ATAU surat yang perlu TTD user ini via letter_signatures)
//   none  = tidak ada akses sama sekali

const SYSTEM_PERMISSIONS: Record<string, Record<Module, Level>> = {
  owner: {
    website:  "full", surat:    "full", keuangan: "full",
    toko:     "full", donasi:   "full", event:    "full",
    dokumen:  "full", anggota:  "full", media:    "full", pengurus: "full",
    pengumuman: "full", laporan: "full", notulensi: "full",
  },
  ketua: {
    website:  "full", surat:    "full", keuangan: "full",
    toko:     "full", donasi:   "full", event:    "full",
    dokumen:  "full", anggota:  "full", media:    "full", pengurus: "full",
    pengumuman: "full", laporan: "full", notulensi: "full",
  },
  sekretaris: {
    website:  "full", surat:    "full", keuangan: "read",
    toko:     "read", donasi:   "read", event:    "full",
    dokumen:  "full", anggota:  "full", media:    "full", pengurus: "full",
    pengumuman: "full", laporan: "full", notulensi: "full",
  },
  bendahara: {
    website:  "none", surat:    "own",  keuangan: "full",
    toko:     "read", donasi:   "read", event:    "read",
    dokumen:  "read", anggota:  "none", media:    "read", pengurus: "read",
    pengumuman: "own", laporan: "edit", notulensi: "full",
  },
};

// ─── Core: getPermission ──────────────────────────────────────────────────────

/**
 * Ambil level akses user untuk modul tertentu.
 * System role → dari SYSTEM_PERMISSIONS.
 * Custom role → dari custom_roles.permissions JSONB.
 */
export function getPermission(user: TenantUserForPermission, module: Module): Level {
  const level = rolePermission(user, module);
  return level !== "none" && isReadOnly(user, module) ? "read" : level;
}

export const isReadOnly = (user: TenantUserForPermission, module: Module): boolean =>
  !!user.readOnly?.includes(module);

function rolePermission(user: TenantUserForPermission, module: Module): Level {
  if (user.role in SYSTEM_PERMISSIONS) {
    return SYSTEM_PERMISSIONS[user.role]![module] ?? "none";
  }

  if ((user.role === "custom" || user.role === "divisi") && user.customRole) {
    const perms = user.customRole.permissions as Record<string, string> | null;
    const level = perms?.[module];
    if (level && (["full", "edit", "read", "own", "none"] as string[]).includes(level)) {
      return level as Level;
    }
  }

  return "none";
}

// ─── Core: canAccess ─────────────────────────────────────────────────────────

/**
 * Cek apakah user punya akses minimal `required` untuk modul.
 *
 * Hierarki linear: full(3) > read(1) > none(0)
 *
 * "own" adalah special case:
 *   canAccess(user, mod, "own")  → true jika level adalah own/read/full (bukan none)
 *   canAccess(user, mod, "read") → "own" TIDAK cukup (own ≠ read semua item)
 *   canAccess(user, mod, "full") → "own" TIDAK cukup
 *
 * Contoh:
 *   bendahara (surat: "own") + required "own"  → true (bisa buat + lihat milik sendiri)
 *   bendahara (surat: "own") + required "read" → false (tidak bisa lihat semua surat)
 *   sekretaris (surat: "full") + required "own" → true (full mencakup own)
 */
export function canAccess(
  user: TenantUserForPermission,
  module: Module,
  required: Level,
): boolean {
  const level = getPermission(user, module);

  if (level === "none") return false;
  if (level === required) return true;

  // "own" required: semua level selain "none" memenuhi
  if (required === "own") return true;

  // user punya "own" tapi required "read" atau "full" → tidak cukup
  if (level === "own") return false;

  // Linear comparison: full(3) vs read(1)
  return (
    LEVEL_ORDER[level as Exclude<Level, "own">] >=
    LEVEL_ORDER[required as Exclude<Level, "own">]
  );
}

// ─── Convenience Functions ────────────────────────────────────────────────────

/** Boleh tambah / ubah / aksi admin (level Edit atau Full) */
export const canEdit = (u: TenantUserForPermission, m: Module): boolean =>
  canAccess(u, m, "edit");

/** Boleh menghapus — hanya level Full */
export const canDelete = (u: TenantUserForPermission, m: Module): boolean =>
  getPermission(u, m) === "full";

/** Boleh membuat: Edit/Full, atau "Sendiri". Level Lihat TIDAK boleh. */
export const canWrite = (u: TenantUserForPermission, m: Module): boolean =>
  canEdit(u, m) || getPermission(u, m) === "own";

const ALL_MODULES = Object.keys(SYSTEM_PERMISSIONS.owner!) as Module[];
/** Punya hak tulis di modul mana pun — syarat unggah berkas (dipakai lintas modul) */
export const canWriteAny = (u: TenantUserForPermission): boolean =>
  ALL_MODULES.some((m) => canWrite(u, m));
export const canSeeAny = (u: TenantUserForPermission): boolean =>
  ALL_MODULES.some((m) => getPermission(u, m) !== "none");

/** Read access: minimal bisa lihat list + detail */
export const hasReadAccess = (u: TenantUserForPermission, m: Module): boolean =>
  canAccess(u, m, "read");

/** Own-only access: level akses persis "own" — buat + lihat milik sendiri */
export const isOwnOnly = (u: TenantUserForPermission, m: Module): boolean =>
  getPermission(u, m) === "own";

/** Tidak punya akses apapun ke modul ini */
export const hasNoAccess = (u: TenantUserForPermission, m: Module): boolean =>
  getPermission(u, m) === "none";

/**
 * Konfirmasi pembayaran — cross-cutting concern.
 * Bisa confirm payment jika:
 *   (a) punya full access ke modul sumber (owner/ketua/sekretaris untuk event dll)
 *   (b) punya full access ke keuangan (bendahara + custom dengan keuangan:full)
 */
export const canConfirmPayment = (u: TenantUserForPermission, module: Module): boolean =>
  canEdit(u, module) || canEdit(u, "keuangan");

/**
 * Scope surat untuk query filter.
 * "all"  → lihat semua surat organisasi (owner, ketua, sekretaris, custom:full/read)
 * "own"  → hanya surat yang dibuat sendiri + surat yang perlu TTD via letter_signatures
 * "none" → tidak bisa akses halaman surat sama sekali
 */
export function getSuratScope(user: TenantUserForPermission): "all" | "own" | "none" {
  const level = getPermission(user, "surat");
  if (level === "none") return "none";
  if (level === "own")  return "own";
  return "all"; // full atau read → lihat semua
}

/** User harus diblok dari dashboard (tidak ada di tenant.users, atau role tidak valid) */
export const isDashboardBlocked = (u: TenantUserForPermission): boolean =>
  !["owner", "ketua", "sekretaris", "bendahara", "custom", "divisi"].includes(u.role);

/** User bisa manage users dan roles (Settings → Users, Settings → Roles) */
export const canManageUsers = (u: TenantUserForPermission): boolean =>
  ["owner", "ketua"].includes(u.role);

/** Pemilik organisasi — satu-satunya yang boleh melewati aturan normal (mis. kuota event penuh). */
export const isOwner = (u: TenantUserForPermission): boolean => u.role === "owner";

/** Kelola keanggotaan & pengguna dashboard: sekretaris setara ketua (keputusan user 2026-12-24). */
export const canManageMembership = (u: TenantUserForPermission): boolean =>
  ["owner", "ketua", "sekretaris"].includes(u.role);

/**
 * Role yang boleh diberikan lewat undangan/aktivasi/ubah role. "owner" hanya satu per tenant
 * dan hanya dibuat platform admin. Tipe TypeScript tidak berlaku saat runtime — wajib dicek di server.
 */
export const isAssignableRole = (role: unknown): boolean =>
  typeof role === "string" && ["ketua", "sekretaris", "bendahara", "custom"].includes(role);

export const INVALID_ROLE_MESSAGE = "Role tidak valid. Owner hanya satu dan tidak bisa diberikan dari sini.";

/** Peran penugasan pengurus: peran yang bisa diberikan + "divisi" (hanya lewat modul Pengurus). */
export const isOfficerRole = (role: unknown): boolean => role === "divisi" || isAssignableRole(role);

export const MODULE_OPTIONS: { value: Module; label: string }[] = [
  { value: "website", label: "Website" }, { value: "surat", label: "Surat" }, { value: "keuangan", label: "Keuangan" },
  { value: "toko", label: "Toko" }, { value: "donasi", label: "Donasi" }, { value: "event", label: "Event" },
  { value: "dokumen", label: "Dokumen" }, { value: "anggota", label: "Anggota" }, { value: "media", label: "Media" },
  { value: "pengurus", label: "Pengurus" }, { value: "pengumuman", label: "Pengumuman" }, { value: "laporan", label: "Laporan Tahunan" },
  { value: "notulensi", label: "Notulensi" },
];
export const LEVEL_OPTIONS: { value: Level; label: string }[] = [
  { value: "none", label: "Tidak" }, { value: "read", label: "Lihat" }, { value: "own", label: "Sendiri" },
  { value: "edit", label: "Edit" }, { value: "full", label: "Full" },
];

/** Buang modul/level tak dikenal dan "none" (= tidak disimpan). */
export function cleanPermissions(input: unknown): Partial<Record<Module, Level>> {
  const raw = (input && typeof input === "object" ? input : {}) as Record<string, unknown>;
  return Object.fromEntries(MODULE_OPTIONS.flatMap(({ value }) => {
    const level = raw[value];
    return level !== "none" && LEVEL_OPTIONS.some((l) => l.value === level) ? [[value, level as Level]] : [];
  }));
}

/** Dua divisi → per modul diambil yang paling tinggi ("own" di bawah "read"). */
export function mergePermissions(list: unknown[]): Partial<Record<Module, Level>> {
  const rank: Record<Level, number> = { none: 0, own: 1, read: 2, edit: 3, full: 4 };
  const out: Partial<Record<Module, Level>> = {};
  for (const item of list) {
    for (const [mod, level] of Object.entries(cleanPermissions(item)) as [Module, Level][]) {
      if (rank[level] > rank[out[mod] ?? "none"]) out[mod] = level;
    }
  }
  return out;
}
