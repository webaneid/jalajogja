"use client";

// Izin user dashboard untuk menyembunyikan tombol. Hanya tampilan — penjaga sebenarnya di server action.
import { createContext, useContext } from "react";
import { canDelete, canWrite, type Module, type TenantUserForPermission } from "@/lib/permissions";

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
      Anda hanya bisa melihat modul ini. Perubahan tidak akan tersimpan.
    </p>
  );
}
