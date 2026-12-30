// Lampiran keuangan laporan: saringan isian dan hitungan rekap. Fungsi murni, tanpa DB.
import assert from "node:assert/strict";
import { cleanFinance, financeAmounts, monthlyRecap, periodMonths, totalOf, MAX_FINANCE_ROWS } from "@/lib/report-finance";
import { cleanPatch } from "@/lib/report-patch";

const months = periodMonths("2026-01-01", "2026-12-31");
assert.equal(months.length, 12);
assert.deepEqual(periodMonths("2025-11-15", "2026-02-01"), ["2025-11", "2025-12", "2026-01", "2026-02"]);

const clean = cleanFinance({
  income: [{ label: " Booth ", amount: 602370017 }, { label: "", amount: 0 }, { label: "x", amount: -5 }, "rusak"],
  expense: Array.from({ length: 100 }, () => ({ label: "a", amount: 1 })),
  months: { "2026-01": { in: 5526321, out: 714124 }, "2026-13": { in: 1, out: 1 }, "__proto__": { in: 1 }, "2026-02": { in: "abc", out: 0 } },
});
assert.deepEqual(clean.income, [{ label: "Booth", amount: 602370017 }, { label: "x", amount: 0 }]);
assert.equal(clean.expense.length, MAX_FINANCE_ROWS);
assert.deepEqual(Object.keys(clean.months), ["2026-01"]);
assert.deepEqual(cleanFinance(null), { income: [], expense: [], months: {} });
assert.equal(totalOf(clean.expense), MAX_FINANCE_ROWS);

const [jan, feb] = monthlyRecap(months, clean.months, 57041577);
assert.equal(jan!.balance, 61853774, "saldo Januari sama dengan rekap bendahara");
assert.equal(feb!.balance, 61853774, "bulan kosong tidak mengubah saldo");

const patch = cleanPatch({ fields: {} });
assert.ok(patch.ok && patch.finance === undefined, "simpan bagian lain tidak menimpa rincian");
// Kategori pedoman: hanya yang sesuai sisinya, dan wajib saat disimpan
const detail = cleanFinance({
  income: [{ label: "Booth", amount: 50, category: "fin.usaha" }, { label: "Buku", amount: 25, category: "fin.usaha" },
    { label: "Iuran", amount: 10, category: "fin.iuran" }, { label: "salah sisi", amount: 1, category: "fin.program" }],
  expense: [],
});
assert.equal(detail.income[3]!.category, undefined);
const { amounts, auto } = financeAmounts({ "fin.usaha": "999", "fin.donasi": "7", "fin.operasional": "40" }, detail);
assert.deepEqual(auto, { in: true, out: false });
assert.equal(amounts["fin.usaha"], 75);
assert.equal(amounts["fin.iuran"], 10);
assert.equal(amounts["fin.donasi"], 0, "sisi terhitung mengabaikan isian manual");
assert.equal(amounts["fin.operasional"], 40, "sisi tanpa rincian tetap manual");
assert.equal(financeAmounts({ "fin.usaha": "999" }, cleanFinance({ income: [{ label: "lama", amount: 5 }] })).amounts["fin.usaha"], 999,
  "rincian lama tanpa kategori tidak menghapus angka manual");
assert.equal(cleanPatch({ finance: { income: [{ label: "x", amount: 1 }] } }).ok, false, "tanpa kategori ditolak");
assert.equal(cleanPatch({ finance: { income: [{ label: "x", amount: 1, category: "fin.iuran" }] } }).ok, true);
console.log("smoke-report-finance: lulus");
