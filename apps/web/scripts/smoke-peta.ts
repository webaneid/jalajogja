// Uji peta sebaran terhadap DB LOKAL: agregat cocok dengan statistik, tanpa data pribadi.
// Jalankan: bun run --preload ./scripts/stub-server-only.ts scripts/smoke-peta.ts
import { db, tenants } from "@jalajogja/db";
import { computePetaSebaran } from "@/lib/peta-sebaran.server";
import { computeMemberStatistics } from "@/lib/member-statistics.server";

if (!/localhost|127\.0\.0\.1/.test(process.env.DATABASE_URL ?? "")) throw new Error("Hanya untuk DB lokal");

let gagal = 0;
const cek = (nama: string, ok: boolean) => { console.log(`${ok ? "OK " : "GAGAL"} ${nama}`); if (!ok) gagal++; };
const modules = { usaha: true, pesantren: true, profesional: true };

for (const t of await db.select({ id: tenants.id, slug: tenants.slug }).from(tenants)) {
  const [layers, stats] = await Promise.all([computePetaSebaran(t.id, modules, {}), computeMemberStatistics(t.id)]);
  const total = (k: string) => {
    const l = layers.find((x) => x.key === k);
    return l ? l.unmapped + l.points.reduce((n, p) => n + p.count, 0) : null;
  };
  console.log(t.slug, layers.map((l) => `${l.key}:${l.points.length} kab/${total(l.key)}`).join(" "));
  cek("total usaha = statistik", (total("usaha") ?? stats.totalUsaha) === stats.totalUsaha || total("usaha") === null);
  cek("payload hanya agregat", layers.every((l) => l.points.every((p) => Object.keys(p).sort().join() === "count,id,lat,lng,name")));
}
const semuaMati = await computePetaSebaran("00000000-0000-0000-0000-000000000000", modules, {});
cek("tenant tak dikenal = kosong", semuaMati.length === 0);
console.log(gagal ? `${gagal} GAGAL` : "SEMUA LULUS");
process.exit(gagal ? 1 : 0);
