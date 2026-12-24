// Uji URL daftar anggota. Jalankan: bun run scripts/smoke-members-url.ts
import { membersHref, parsePage } from "../lib/members-list-url";

let gagal = 0;
const cek = (nama: string, ok: boolean) => { console.log(`${ok ? "OK " : "GAGAL"} ${nama}`); if (!ok) gagal++; };

for (const [masuk, hasil] of [["abc", 1], ["", 1], [undefined, 1], ["-3", 1], ["0", 1], ["2", 2], ["1e9x", 1], ["999999999999", 100000]] as const)
  cek(`page ${String(masuk)} → ${hasil}`, parsePage(masuk) === hasil);

const href = membersHref("s", { q: "A & B #1", status: "active", unclaimed: true, incomplete: true, page: 2 });
const u = new URL(href, "http://x");
cek("q utuh", u.searchParams.get("q") === "A & B #1");
cek("semua filter ikut", u.searchParams.get("status") === "active" && u.searchParams.get("unclaimed") === "1"
  && u.searchParams.get("incomplete") === "1" && u.searchParams.get("page") === "2");
cek("tanpa filter = alamat polos", membersHref("s", { q: "", status: "", page: 1 }) === "/app/s/members");
console.log(gagal ? `${gagal} GAGAL` : "SEMUA LULUS");
process.exit(gagal ? 1 : 0);
