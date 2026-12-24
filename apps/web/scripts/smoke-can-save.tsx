// Uji CanSave dengan render sebenarnya. Jalankan: bun run scripts/smoke-can-save.tsx
import { renderToStaticMarkup } from "react-dom/server";
import { PermissionProvider, CanSave } from "../components/dashboard/permission-context";

let gagal = 0;
const cek = (nama: string, ok: boolean) => { console.log(`${ok ? "OK " : "GAGAL"} ${nama}`); if (!ok) gagal++; };
const tampil = (role: string | null, module: any, permissions?: Record<string, string>) => {
  const isi = <CanSave module={module}><button>Simpan</button></CanSave>;
  return renderToStaticMarkup(role
    ? <PermissionProvider user={{ role, customRole: permissions ? { permissions } : null }}>{isi}</PermissionProvider>
    : isi).includes("Simpan");
};

cek("owner melihat", tampil("owner", "toko"));
cek("sekretaris (toko: lihat) tidak", !tampil("sekretaris", "toko"));
cek("sekretaris (website: full) melihat", tampil("sekretaris", "website"));
cek("bendahara (surat: sendiri) melihat", tampil("bendahara", "surat"));
cek("kustom lihat tidak", !tampil("custom", "event", { event: "read" }));
cek("kustom edit melihat", tampil("custom", "event", { event: "edit" }));
cek("salah satu modul cukup", tampil("custom", ["toko", "keuangan"], { toko: "read", keuangan: "edit" }));
cek("tanpa hak di keduanya tidak", !tampil("sekretaris", ["toko", "keuangan"]));
cek("tanpa konteks izin (portal produsen) melihat", tampil(null, "toko"));
cek("media: bendahara (media lihat) tetap melihat", tampil("bendahara", "any"));
cek("media: kustom semua lihat tidak", !tampil("custom", "any", { media: "read", website: "read" }));
cek("manage: ketua melihat", tampil("ketua", "manage"));
cek("manage: kustom toko full tidak", !tampil("custom", "manage", { toko: "full" }));
console.log(gagal ? `${gagal} GAGAL` : "SEMUA LULUS");
process.exit(gagal ? 1 : 0);
