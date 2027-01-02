"use client";

// Izin user dashboard untuk menyembunyikan tombol. Hanya tampilan — penjaga sebenarnya di server action.
import { createContext, useContext } from "react";
import { isReadOnly, canDelete, canWrite, canWriteAny, canManageUsers, type Module, type TenantUserForPermission } from "@/lib/permissions";

const Ctx = createContext<TenantUserForPermission | null>(null);

export function PermissionProvider({ user, children }: { user: TenantUserForPermission; children: React.ReactNode }) {
  return <Ctx.Provider value={user}>{children}</Ctx.Provider>;
}

export function Can({ action, module, children }: { action: "write" | "delete"; module: Module; children: React.ReactNode }) {
  const user = useContext(Ctx);
  const ok = !!user && (action === "delete" ? canDelete(user, module) : canWrite(user, module));
  return ok ? <>{children}</> : null;
}

export function ReadOnlyNotice({ module }: { module: Module }) {
  const user = useContext(Ctx);
  if (!user || canWrite(user, module)) return null;
  return (
    <p className="mb-3 rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-800">
      {isReadOnly(user, module)
        ? "Fitur ini belum dipakai di organisasi Anda. Silakan lihat-lihat; tidak ada yang bisa diubah."
        : "Anda hanya bisa melihat modul ini. Perubahan tidak akan tersimpan."}
    </p>
  );
}

// Untuk tombol Simpan/Publish: sembunyikan HANYA bila jelas tak punya hak tulis. Tanpa konteks izin
// (mis. portal produsen yang memakai form sama) tetap tampil — server action tetap memeriksa.
// "any" = hak tulis di modul mana pun (berkas/media lintas modul); "manage" = khusus owner/ketua (canManageUsers).
export function CanSave({ module, children }: { module: Module | Module[] | "any" | "manage"; children: React.ReactNode }) {
  const user = useContext(Ctx);
  const ok = !user || (module === "any" ? canWriteAny(user)
    : module === "manage" ? canManageUsers(user)
    : (Array.isArray(module) ? module : [module]).some((m) => canWrite(user, m)));
  return ok ? <>{children}</> : null;
}
