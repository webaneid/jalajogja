// bun run scripts/smoke-safe-links.ts
import { safeHref, safeLinkInput } from "../lib/safe-url";
import { splitBusinessFields } from "../lib/import-anggota-mapping";

let failed = 0;
const eq = (label: string, got: unknown, want: unknown) => {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  console.log(ok ? "OK   " : "GAGAL", label, ok ? "" : JSON.stringify(got));
  if (!ok) failed++;
};
for (const bad of ["javascript:alert(1)", " JavaScript:alert(1)", "java\tscript:alert(1)", "\u0001javascript:x", "data:text/html,x", "vbscript:x"]) {
  eq(`tolak ${JSON.stringify(bad)}`, [safeLinkInput(bad), safeHref(bad)], [null, null]);
}
eq("nama akun tetap", safeLinkInput(" budi.santoso "), "budi.santoso");
eq("tanpa skema diberi https", safeHref("www.contoh.com/a"), "https://www.contoh.com/a");
eq("http tetap", safeHref("http://contoh.com"), "http://contoh.com");
eq("nama berkoma utuh", splitBusinessFields("Tekstil, Konveksi & Fashion, Kuliner"), ["Tekstil, Konveksi & Fashion", "Kuliner"]);
eq("pisah biasa", splitBusinessFields("Peternakan, lainnya, Desain"), ["Peternakan", "Desain"]);
console.log(failed ? `${failed} GAGAL` : "SEMUA LULUS");
process.exit(failed ? 1 : 0);
