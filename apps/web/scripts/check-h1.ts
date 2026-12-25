// Penjaga SEO: setiap halaman publik harus punya TEPAT SATU <h1>. Jalankan terhadap server yang hidup:
//   bun run scripts/check-h1.ts http://localhost:6210/forcreator [...basis lain]
const ARCHIVES = ["", "/post", "/agenda", "/produk", "/campaign", "/anggota", "/usaha", "/pesantren", "/profesional", "/statistik", "/dokumen", "/pengumuman", "/login"];

let bad = 0;
for (const base of process.argv.slice(2)) {
  const root = new URL(base);
  const prefix = root.pathname.replace(/\/$/, "");
  const get = async (url: string) => (await fetch(url, { signal: AbortSignal.timeout(90_000) }));
  const locs = async (url: string) => [...(await (await get(url)).text()).matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]!);
  // Sitemap memakai domain produksi — ambil path-nya saja lalu uji ke server ini
  const local = (u: string) => root.origin + new URL(u.replaceAll("&amp;", "&")).pathname;

  const pages = new Set<string>(ARCHIVES.map((p) => `${root.origin}${prefix}${p}`));
  for (const child of await locs(`${root.origin}${prefix}/sitemap.xml`)) {
    for (const loc of await locs(local(child))) pages.add(local(loc));
  }

  let checked = 0;
  for (const url of pages) {
    const res = await get(url);
    if (res.status !== 200) continue;
    const html = (await res.text()).replace(/<script[\s\S]*?<\/script>/g, "");
    const h1 = html.match(/<h1[\s>]/g)?.length ?? 0;
    checked++;
    if (h1 !== 1) { bad++; console.log(`H1=${h1}  ${url}`); }
  }
  console.log(`${base}: ${checked} halaman diperiksa`);
}
console.log(bad ? `GAGAL: ${bad} halaman` : "LULUS: semua tepat satu H1");
process.exit(bad ? 1 : 0);

export {};
