// Matriks izin peran. cd apps/web && bun run scripts/smoke-permissions.ts
import { canEdit, canDelete, canWrite, canWriteAny, canSeeAny, canManageMembership, hasReadAccess, type TenantUserForPermission } from "../lib/permissions";

let fails = 0;
const ok = (n: string, v: boolean) => { if (!v) { fails++; console.log("FAIL " + n); } };
const custom = (level: string): TenantUserForPermission => ({ role: "custom", customRole: { permissions: { anggota: level } } });

//                     lihat  buat   ubah   hapus
const expect = { none: [false, false, false, false], own: [false, true, false, false], read: [true, false, false, false],
                 edit: [true, true, true, false],    full: [true, true, true, true] } as const;
for (const [level, e] of Object.entries(expect)) {
  const u = custom(level);
  const got = [hasReadAccess(u, "anggota"), canWrite(u, "anggota"), canEdit(u, "anggota"), canDelete(u, "anggota")];
  ok(`${level}: ${got} != ${e}`, got.every((v, i) => v === e[i]));
  ok(`${level}: modul lain tetap tertutup`, !hasReadAccess(u, "website") && !canWrite(u, "surat"));
  ok(`${level}: tidak bisa mengelola pengguna`, !canManageMembership(u));
}
ok("level tak dikenal = none", !canSeeAny(custom("apa")) && !canWriteAny(custom("read")));
ok("ketua & sekretaris anggota penuh", ["ketua", "sekretaris"].every((role) => canDelete({ role }, "anggota") && canManageMembership({ role })));
ok("bendahara", !canSeeAny({ role: "x" }) && !hasReadAccess({ role: "bendahara" }, "anggota") && !canManageMembership({ role: "bendahara" }));
console.log(fails ? `${fails} GAGAL` : "SEMUA LULUS");
process.exit(fails ? 1 : 0);
