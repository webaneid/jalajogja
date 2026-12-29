// Urutan susunan pengurus publik (§ 14). Fungsi murni, tanpa DB.
import assert from "node:assert/strict";
import { displayOrder, orderDivisions } from "@/lib/officer-board";

const div = (id: string, sortOrder: number, parentId: string | null = null) => ({ id, name: id, sortOrder, parentId });
const ids = (list: { id: string }[]) => list.map((d) => d.id).join(",");

assert.equal(ids(orderDivisions([div("c", 2), div("a", 0), div("b", 1)])), "a,b,c", "nomor urut");
assert.equal(ids(orderDivisions([div("anak", 0, "induk"), div("cucu", 0, "anak"), div("induk", 0)])), "induk,anak,cucu", "hirarki bila nomor sama");
assert.equal(ids(orderDivisions([div("anak", 0, "induk"), div("induk", 5)])), "anak,induk", "nomor urut mengalahkan hirarki");
assert.equal(orderDivisions([div("x", 0, "y"), div("y", 0, "x")]).length, 2, "data melingkar tidak macet");
assert.deepEqual([0, 1, 2, 99].map(displayOrder), [0, 1, 1, 1]);
console.log("smoke-officer-board: lulus");
