// Aturan SEO yang tidak boleh mundur (docs/rencana-audit-seo.md). Murni, tanpa database.
// Jalankan: bun run scripts/smoke-seo.ts
import { generateMetadata, buildTitle, isThinDescription } from "../lib/seo";
import { serializeLd, productLd, eventLd, organizationLd } from "../lib/structured-data";
import { socialHref, sameAsLinks, twitterSite } from "../lib/social-url";
import { parseGtin, cleanCondition } from "../lib/product-identity";

let failed = 0;
const ok = (name: string, cond: boolean) => { console.log(`${cond ? "PASS" : "FAIL"} ${name}`); if (!cond) failed++; };
const desc = (p: { description?: string; siteDescription: string | null }) =>
  generateMetadata({ title: "Judul", siteName: "Org", ...p }).description;

ok("cadangan: deskripsi singkat tenant", desc({ siteDescription: "Tentang kami" }) === "Judul — Tentang kami");
ok("cadangan: nama tenant", desc({ siteDescription: null }) === "Judul — Org");
ok("cadangan: JSON susunan section tidak bocor", desc({ description: '{"sections":[]}', siteDescription: null }) === "Judul — Org");
ok("cadangan: HTML dibuang", desc({ description: "<p>Isi <b>konten</b></p>", siteDescription: "x" }) === "Isi konten");
ok("judul: nama tenant sekali", buildTitle("Org", "Org") === "Org" && buildTitle("Masuk", "Org") === "Masuk | Org");
ok("judul: tidak dipotong", buildTitle("A".repeat(80), "Org").length === 80);
ok("JSON-LD: tag penutup di-escape", !serializeLd({ name: "</script><script>x" }).includes("<"));
ok("produk: harga 0 tidak dicetak", productLd({ name: "a", url: "u", images: [], priceMin: 0, priceMax: 0, inStock: true, sellerName: "s" }) === null);
ok("event: tanpa tempat tidak dicetak", eventLd({ name: "a", url: "u", startsAt: new Date(), organizer: { name: "o", url: "u" }, prices: [] }) === null);
ok("event: tautan daring tidak diumumkan", !serializeLd(eventLd({ name: "a", url: "u", startsAt: new Date(), location: "https://zoom.example/rahasia", organizer: { name: "o", url: "u" }, prices: [] })!).includes("rahasia"));
ok("organisasi: kolom kosong dibuang", !("sameAs" in organizationLd({ name: "o", url: "u", sameAs: [] })));
ok("sosmed: nama akun & alamat", socialHref("instagram", "@abc") === "https://instagram.com/abc" && socialHref("instagram", "instagram.com/abc") === "https://instagram.com/abc");
ok("sosmed: skema berbahaya ditolak", socialHref("website", "javascript:alert(1)") === null);
ok("sosmed: sameAs tanpa WhatsApp", sameAsLinks({ instagram: "a", whatsapp: "62811" }).length === 1);
ok("sosmed: twitter:site", twitterSite("abc") === "@abc" && twitterSite("https://contoh.com/x") === null);
ok("barcode: ISBN sah / salah", (parseGtin("978-602-03-3295-6") as { value: string }).value === "9786020332956" && !parseGtin("9786020332957").ok);
ok("kondisi asing → baru", cleanCondition("x") === "new");
ok("halaman usaha tipis", isThinDescription("Jual baju") && !isThinDescription("Menjual busana muslim untuk seluruh keluarga sejak 2010"));

console.log(failed ? `\n${failed} GAGAL` : "\nSEMUA LULUS");
process.exit(failed ? 1 : 0);
