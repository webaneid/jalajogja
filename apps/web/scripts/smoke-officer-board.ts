// Urutan susunan pengurus publik (§ 14). Fungsi murni, tanpa DB.
import assert from "node:assert/strict";
import { displayOrder, divisionRows } from "@/lib/officer-board";

const div = (id: string, sortOrder: number, parentId: string | null = null) => ({ id, name: id, sortOrder, parentId });
const ids = (list: { id: string }[]) => list.map((d) => d.id).join(",");

const rows = (list: ReturnType<typeof div>[]) => divisionRows(list).map(ids).join(" | ");
assert.equal(rows([div("c", 2), div("a", 0), div("b", 1)]), "a | b | c", "nomor urut");
assert.equal(rows([div("ketua 2", 1), div("umum", 0), div("ketua 1", 1)]), "umum | ketua 1,ketua 2", "nomor sama = satu baris");
assert.equal(rows([div("anak", 0, "induk"), div("cucu", 0, "anak"), div("induk", 0)]), "induk | anak | cucu", "tanpa nomor: hirarki");
assert.equal(rows([div("anak", 0, "induk"), div("induk", 5)]), "anak | induk", "nomor urut mengalahkan hirarki");
assert.equal(divisionRows([div("x", 0, "y"), div("y", 0, "x")]).flat().length, 2, "data melingkar tidak macet");
assert.deepEqual([0, 1, 2, 99].map(displayOrder), [0, 1, 1, 1]);
console.log("smoke-officer-board: lulus");
