// bun run scripts/smoke-nav-menu.ts — aturan menu + logika penyusun (tanpa DB).
import { buildNavTree, parseNavMenu, sanitizeNavMenu } from "../lib/nav-menu";
import { indent, moveItem, moveSibling, outdent, removeItem, toEditorItems, toNavMenu, type EditorItem } from "../lib/nav-menu-editor";

let failed = 0;
const check = (name: string, ok: boolean) => { if (!ok) failed++; console.log(ok ? "ok   " : "GAGAL", name); };
const it = (id: string, href = `/x/${id}`, parentId?: string) => ({ id, label: id, href, order: 0, ...(parentId ? { parentId } : {}) });
const save = (v: unknown) => sanitizeNavMenu(v);
const ok = (v: unknown) => "menu" in save(v);
const shape = (l: EditorItem[]) => l.map((x) => x.id + x.depth).join(" ");

check("menu lama tetap sah", ok([it("a"), it("b")]));
check("javascript: ditolak", !ok([it("a", "javascript:alert(1)")]));
check("javascript: berkarakter kontrol ditolak", !ok([it("a", "java\tscript:alert(1)")]));
check("data: ditolak", !ok([it("a", "data:text/html,x")]));
check("//host ditolak", !ok([it("a", "//jahat.com")]) && !ok([it("a", "/\\jahat.com")]));
check("www diberi https", (save([it("a", "www.contoh.com")]) as any).menu?.[0].href === "https://www.contoh.com");
check("induk tanpa tautan boleh", ok([it("p", ""), it("c", "/x", "p")]));
check("tanpa tautan tanpa submenu ditolak", !ok([it("p", "")]));
check("induk palsu ditolak", !ok([it("a", "/x", "zz")]));
check("induk harus di atas anaknya", !ok([it("c", "/x", "p"), it("p")]));
check("tingkat ke-4 ditolak", !ok([it("a"), it("b", "/x", "a"), it("c", "/x", "b"), it("d", "/x", "c")]));
check("id ganda ditolak", !ok([it("a"), it("a")]));
check("data lama berbahaya dimatikan saat dibaca", parseNavMenu([it("a", "javascript:alert(1)")])[0]!.href === "");
check("induk hilang → naik ke atas", buildNavTree([it("a", "/x", "zz")]).length === 1);

const base = toEditorItems([it("a"), it("b"), it("c"), it("d")]);
check("geser kanan jadi submenu", shape(moveItem(base, "b", "b", 1).items) === "a0 b1 c0 d0");
check("item pertama tidak bisa digeser", shape(moveItem(base, "a", "a", 1).items) === "a0 b0 c0 d0");
check("kedalaman dijepit", moveItem(base, "b", "b", 9).depth === 1);
check("seret ke bawah", shape(moveItem(base, "a", "c", 0).items) === "b0 c0 a0 d0");
const nested = indent(indent(indent(base, 1), 2), 2);
check("tombol submenu dua tingkat", shape(nested) === "a0 b1 c2 d0");
check("induk membawa anak", shape(moveItem(nested, "a", "d", 0).items) === "d0 a0 b1 c2");
check("induk berisi 2 tingkat tidak bisa jadi anak", moveItem([...nested.slice(3), ...nested.slice(0, 3)], "a", "a", 1).depth === 0);
check("keluarkan tidak mengadopsi saudara", shape(outdent(toEditorItems([it("a"), it("b", "/x", "a"), it("c", "/x", "a")]), 1)) === "a0 c1 b0");
check("turunkan antar saudara", shape(moveSibling(nested, 0, 1)) === "d0 a0 b1 c2");
check("naikkan antar saudara", shape(moveSibling(nested, 3, -1)) === "d0 a0 b1 c2");
check("hapus induk → anak naik", shape(removeItem(nested, 0)) === "b0 c1 d0");
check("bolak-balik ke data sama", shape(toEditorItems(toNavMenu(nested))) === shape(nested));

process.exit(failed ? 1 : 0);
