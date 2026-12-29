// Lampiran keuangan laporan: saringan isian dan hitungan rekap. Fungsi murni, tanpa DB.
import assert from "node:assert/strict";
import { cleanFinance, monthlyRecap, periodMonths, totalOf, MAX_FINANCE_ROWS } from "@/lib/report-finance";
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
console.log("smoke-report-finance: lulus");
