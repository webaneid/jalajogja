import type { Locator, Page } from "playwright";

/** Pencari elemen yang dipakai berulang di alur. Tabel punya dua versi (layar lebar dan HP), jadi hanya ambil yang terlihat. */
export const bantu = (page: Page) => {
  const nampak = (l: Locator) => l.locator("visible=true").first();
  return {
    nampak,
    teks: (t: string | RegExp) => nampak(page.getByText(t)),
    tombol: (nama: string | RegExp, exact = true) => nampak(page.getByRole("button", { name: nama, exact })),
    tautan: (nama: string | RegExp) => nampak(page.getByRole("link", { name: nama })),
    baris: (nama: string) => nampak(page.locator("tbody tr, main li").filter({ hasText: nama })),
    /** Kolom yang labelnya berada tepat di atasnya. */
    isian: (label: string) => nampak(page.locator("div, label").filter({ has: page.locator("> label, > span, > div > label").filter({ hasText: label }) }).last().locator("input, textarea")),
    pilih: async (tombol: string | RegExp, opsi: string) => {
      await nampak(page.locator("button[role=combobox], button[aria-haspopup=dialog]").filter({ hasText: tombol })).click();
      await page.locator("[cmdk-input]").last().fill(opsi);
      await page.locator("[cmdk-item]").filter({ hasText: opsi }).first().click();
    },
  };
};
