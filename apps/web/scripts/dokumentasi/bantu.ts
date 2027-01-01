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
    /** Kolom pilihan berpencarian yang labelnya berada tepat di atasnya. */
    pilihDi: async (label: string, opsi: string) => {
      const kotak = page.locator("div").filter({ has: page.locator("> label, > div > label").filter({ hasText: label }) }).last();
      await nampak(kotak.locator("button[role=combobox], button[aria-haspopup=dialog], button").first()).click();
      const cari = page.locator("[cmdk-input]:visible").last();
      await cari.fill(opsi);
      await page.locator("[cmdk-item]:visible").filter({ hasText: opsi }).first().click();
    },
    /** Kotak "yang Anda sediakan" / "yang Anda cari". */
    tag: async (arah: "Sediakan" | "Cari", ...isi: string[]) => {
      const k = nampak(page.getByLabel(`Produk, Jasa, atau Layanan yang Anda ${arah}`));
      for (const t of isi) { await k.fill(t); await k.press("Enter"); }
    },
    /** Pilih foto lewat jendela "Pilih Foto" milik anggota. */
    unggah: async (label: string, berkas: { name: string; mimeType: string; buffer: Buffer }) => {
      await nampak(page.locator("div").filter({ has: page.locator("> p").filter({ hasText: label }) }).last().getByRole("button", { name: "Pilih Foto" })).click();
      const d = page.getByRole("dialog");
      await d.getByRole("tab", { name: "Upload Baru" }).click();
      await d.locator("#member-media-file-input").setInputFiles(berkas);
      await d.getByRole("button", { name: "Pilih Foto" }).and(page.locator(":enabled")).waitFor({ timeout: 20000 });
      await d.getByRole("button", { name: "Pilih Foto" }).click();
      await d.waitFor({ state: "hidden" });
    },
    /** Unggah gambar baru lewat jendela "Pilih Media" milik pengurus, lalu pakai. */
    unggahMedia: async (pembuka: string | RegExp, berkas: { name: string; mimeType: string; buffer: Buffer }, sebelumPilih?: () => Promise<void>) => {
      await nampak(page.getByText(pembuka)).click();
      const d = page.getByRole("dialog");
      await d.getByRole("tab", { name: "Upload Baru" }).click();
      await d.locator("input[type=file]").setInputFiles(berkas);
      await d.getByRole("button", { name: "Pilih (1)" }).waitFor({ timeout: 20000 });
      await page.locator("[data-sonner-toast]").first().waitFor({ state: "detached", timeout: 8000 }).catch(() => {});
      await sebelumPilih?.();
      await d.getByRole("button", { name: "Pilih (1)" }).click();
      await d.waitFor({ state: "hidden" });
    },
    /** Di HP formulir donasi/event terlipat di bawah layar: buka dulu. */
    bukaLembar: async () => {
      const l = page.locator("div.fixed.bottom-0.max-h-24 > button:visible");
      if (await l.count()) { await l.first().click(); await page.waitForTimeout(600); }
    },
    /** Daftar pilihan pendek tanpa kolom pencarian. */
    opsi: async (sekarang: string | RegExp, baru: string) => {
      await nampak(page.locator("button[role=combobox]").filter({ hasText: sekarang })).click();
      await page.getByRole("option", { name: baru, exact: true }).click();
    },
    /** Tunggu pemberitahuan kecil di pojok layar muncul lalu hilang. */
    sepi: async () => {
      const t = page.locator("[data-sonner-toast]").first();
      await t.waitFor({ timeout: 5000 }).catch(() => {});
      await t.waitFor({ state: "detached", timeout: 10000 }).catch(() => {});
    },
    pilih: async (tombol: string | RegExp, opsi: string) => {
      await nampak(page.locator("button[role=combobox], button[aria-haspopup=dialog]").filter({ hasText: tombol })).click();
      await page.locator("[cmdk-input]").last().fill(opsi);
      await page.locator("[cmdk-item]").filter({ hasText: opsi }).first().click();
    },
  };
};

/** Orang lain menandatangani lewat tautan di perangkatnya sendiri. `tombol` ditekan berurutan. */
export async function tandaTanganiSebagai(page: Page, tautan: string, email: string, password: string, tombol: RegExp[], selesai: RegExp) {
  const lain = await page.context().browser()!.newContext({ locale: "id-ID" });
  const hal = await lain.newPage();
  await hal.goto(tautan);
  await hal.locator("input[type=email]").fill(email);
  await hal.locator("input[type=password]").fill(password);
  await hal.getByRole("button", { name: /Masuk/ }).first().click();
  for (const t of tombol) await hal.getByRole("button", { name: t }).click({ timeout: 20000 });
  await hal.getByText(selesai).first().waitFor({ timeout: 20000 });
  await lain.close();
}
