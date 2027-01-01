import { mkdtemp, readFile, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import * as XLSX from "xlsx";
import type { Alur } from "../ambil-gambar";
import { bantu } from "../bantu";

const alur: Alur = {
  peran: "sekretaris",
  async jalan({ page, hp, buka, foto }) {
    const b = bantu(page);
    await buka("/members");
    await foto("1-import-anggota", { tandai: [b.tautan("Import Anggota")] });
    await b.tautan("Import Anggota").click();
    const unduh = b.tautan("Unduh Template Excel");
    await unduh.waitFor();
    await foto("2-unduh-template", { tandai: [unduh] });
    const [berkas] = await Promise.all([page.waitForEvent("download"), unduh.click()]);
    const folder = await mkdtemp(join(tmpdir(), "impor-"));
    const asli = join(folder, berkas.suggestedFilename());
    await berkas.saveAs(asli);

    // Isi template yang baru diunduh, termasuk satu baris salah dan satu anggota yang sudah ada
    const buku = XLSX.read(await readFile(asli)), lembar = buku.Sheets[buku.SheetNames[0]!]!;
    const kepala = (XLSX.utils.sheet_to_json(lembar, { header: 1 })[0] as string[]);
    console.log("TEMPLATE:", buku.SheetNames, kepala.length, JSON.stringify(XLSX.utils.sheet_to_json(lembar, { header: 1 }).slice(1, 3)));
    const isi = (d: Record<string, string>) => kepala.map((k, i) => (kepala.indexOf(k) === i ? d[k] ?? "" : ""));
    buku.Sheets[buku.SheetNames[0]!] = XLSX.utils.aoa_to_sheet([kepala,
      isi({ Nama: "Salman Alfarisi", "Jenis Kelamin": "Laki-laki", "Tanggal Lahir": "1990-02-11", Alumni: "2009", "No HP": "081200000201", Email: "salman.alfarisi@contoh.test" }),
      isi({ Nama: "Fatimah Zahra", "Jenis Kelamin": "Perempuan", "Tanggal Lahir": "1992-09-05", Alumni: "2011", "No HP": "081200000202", Email: "fatimah.zahra@contoh.test", Profesi: "Juru Ketik Cepat" }),
      isi({ Nama: "Bilal Setiawan", "No HP": "081200000010", "No Stambuk Gontor": "99010", Alamat: "Jl. Contoh No. 5" }),
      isi({ "No HP": "081200000204" }),
    ]);
    const terisi = join(folder, "data-anggota.xlsx");
    await writeFile(terisi, XLSX.write(buku, { type: "buffer", bookType: "xlsx" }));

    await page.locator("input[type=file]").setInputFiles(terisi);
    await foto("3-pilih-file", { tandai: [b.tombol("Upload & Preview")] });
    await b.tombol("Upload & Preview").click();
    const proses = page.getByRole("button", { name: /^Proses \d+ Baris/ });
    await proses.waitFor();
    console.log("PRATINJAU:", (await page.locator("main").last().innerText()).replace(/\s+/g, " ").slice(-1500));
    await foto("4-periksa", { tandai: [proses] });
    await proses.click();
    await page.getByText("Import Selesai").waitFor();
    console.log("SELESAI:", (await page.locator("main").last().innerText()).replace(/\s+/g, " ").slice(-700));
    await foto("5-selesai");
    await buka("/members");
    await b.tautan("Menunggu Persetujuan").click();
    await page.waitForURL(/status=/);
    await page.waitForLoadState("networkidle");
    await foto("6-setujui", { tandai: [...(hp ? [] : [b.tautan("Menunggu Persetujuan")]), b.baris("Salman Alfarisi").getByRole("button", { name: "Setujui" })] });
  },
};
export default alur;
