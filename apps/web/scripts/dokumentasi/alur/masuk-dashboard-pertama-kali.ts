import type { Alur } from "../ambil-gambar";
import { emailPengurus } from "../organisasi-contoh";
import { bantu } from "../bantu";

const SANDI_BARU = "contoh-password-1";

const alur: Alur = {
  peran: "ketua",
  async jalan({ page, hp, password, buka, foto }) {
    const b = bantu(page);
    // Siapkan undangan untuk anggota yang belum punya akun
    await buka("/pengurus/new");
    await b.pilih("Pilih anggota", "Maryam Salsabila");
    await page.getByPlaceholder("mis. Ketua Umum").fill("Anggota Divisi");
    await page.getByText("Aktifkan Akses Dashboard", { exact: true }).click();
    await b.tombol("Pilih role...").click();
    await b.tombol("Sekretaris").click();
    await b.tombol("Tambah Pengurus & Beri Akses").click();
    const undangan = (await page.locator("div.truncate.font-mono").innerText()).trim();
    // Kode aktivasi, pengganti kode WhatsApp/email yang tidak bisa dikirim di lokal
    await buka("/members?q=Maryam");
    await b.nampak(page.locator("tbody, main ul").getByText("Maryam Salsabila")).click();
    await b.tautan("Edit").click();
    const bagian = page.locator("section").filter({ hasText: "Aktifkan akun login" });
    await bagian.getByRole("button", { name: "Tampilkan kode" }).click();
    const kode = (await bagian.locator("span.font-mono").innerText()).trim();
    const aktivasi = (await bagian.getByText("Alamat:").innerText()).replace("Alamat: ", "");

    const masuk = async (selesai: RegExp) => {
      for (let i = 0; i < 6; i++) {
        await page.locator("button[type=submit]", { hasText: "Masuk" }).first().click();
        if (await page.waitForURL(selesai, { timeout: 5000 }).then(() => true, () => false)) return;
      }
      throw new Error(`Gagal masuk: ${page.url().split("?")[0]}`);
    };

    await page.context().clearCookies();
    await page.goto(undangan, { waitUntil: "load" });
    await page.getByText("Anda diundang bergabung").waitFor();
    await foto("1-undangan", { tandai: [b.tautan("Klaim & verifikasi akun")] });
    await page.goto(aktivasi, { waitUntil: "load" });
    await page.getByLabel("Kode aktivasi").fill(kode);
    await page.getByLabel("Password baru").fill(SANDI_BARU);
    await page.getByLabel("Ulangi password").fill(SANDI_BARU);
    await b.tombol("Simpan password").click();
    await page.getByText("Password sudah tersimpan").waitFor();
    const surel = await page.getByText("Password sudah tersimpan").locator("strong").innerText();
    await page.goto(undangan, { waitUntil: "load" });
    await b.tautan("Login untuk menerima undangan").click();
    await page.locator("#email").fill(surel);
    await page.locator("#password").fill(SANDI_BARU);
    await masuk(/\/invite/);
    await b.tombol("Terima Undangan & Masuk Dashboard").waitFor();
    await foto("2-terima-undangan", { tandai: [b.tombol("Terima Undangan & Masuk Dashboard")] });
    await b.tombol("Terima Undangan & Masuk Dashboard").click();
    await page.waitForURL(/app\/forum-contoh\/dashboard/);
    await page.getByText("Ringkasan organisasi").waitFor();

    const asal = new URL(undangan).origin;
    await page.context().clearCookies();
    await page.goto(`${asal}/app/login`, { waitUntil: "load" });
    await page.locator("#email").fill(emailPengurus("ketua"));
    await page.locator("input[type=password]").fill(password);
    await foto("3-halaman-masuk", { tandai: [b.tombol("Masuk")] });
    await masuk(/forum-contoh\/dashboard/);
    await page.getByText("Ringkasan organisasi").waitFor();
    await page.waitForTimeout(1500);
    await foto("4-dashboard", hp ? { tandai: [page.getByLabel("Buka menu")] } : {});

    await page.context().clearCookies();
    await page.goto(`${asal}/app/lupa-password`, { waitUntil: "load" });
    await page.locator("#reset-email").fill(emailPengurus("ketua"));
    await foto("5-lupa-password", { tandai: [b.tombol("Kirim Tautan Reset")] });
  },
};
export default alur;
