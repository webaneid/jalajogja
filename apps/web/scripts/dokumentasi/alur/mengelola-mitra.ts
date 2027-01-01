import type { Alur } from "../ambil-gambar";
import { bantu } from "../bantu";
import { ajukanMitra } from "../produsen-contoh";

const alur: Alur = {
  peran: "ketua",
  async jalan({ page, buka, foto }) {
    const b = bantu(page);
    await ajukanMitra();
    await ajukanMitra("Konveksi Amanah");
    await buka("/toko/mitra");
    const baris = (nama: string) => b.baris(nama);
    await foto("1-pengajuan", { tandai: [baris("Dapur Aisyah").getByRole("button", { name: "Setujui" })] });
    await baris("Dapur Aisyah").getByRole("button", { name: "Setujui" }).click();
    await baris("Dapur Aisyah").getByText("Disetujui").waitFor();
    await baris("Konveksi Amanah").getByRole("button", { name: "Tolak" }).click();
    await page.getByPlaceholder("Alasan penolakan untuk dikirim ke pemohon...").fill("Lengkapi dulu foto dan alamat usahanya.");
    await foto("2-tolak", { tandai: [b.tombol("Tolak Pengajuan")] });
    await b.tombol("Tolak Pengajuan").click();
    await baris("Konveksi Amanah").getByText("Ditolak").waitFor();
    // Tab Mitra Aktif baru berisi setelah halaman dimuat ulang
    await buka("/toko/mitra");
    await b.tombol("Mitra Aktif (1)").click();
    await foto("3-mitra-aktif", { tandai: [b.tombol("Suspend")] });
    await b.tombol("Suspend").click();
    await page.getByPlaceholder("Alasan suspend...").fill("Produk tidak sesuai foto.");
    await foto("4-suspend", { tandai: [b.tombol("Suspend Mitra")] });
    await b.tombol("Suspend Mitra").click();
    await b.tombol("Aktifkan").waitFor();
    await foto("5-aktifkan-lagi", { tandai: [b.tombol("Aktifkan")] });
    await b.tombol("Aktifkan").click();
    await b.tombol("Suspend").waitFor();
  },
};
export default alur;
