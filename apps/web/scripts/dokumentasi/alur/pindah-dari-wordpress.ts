import type { Alur } from "../ambil-gambar";
import { bantu } from "../bantu";

const butir = (id: number, judul: string, jenis: string, isi: string) => `<item><title>${judul}</title><link>https://lama.contoh.test/?p=${id}</link>
<content:encoded><![CDATA[<p>${isi}</p>]]></content:encoded><excerpt:encoded><![CDATA[]]></excerpt:encoded>
<wp:post_id>${id}</wp:post_id><wp:post_date><![CDATA[2025-08-1${id} 09:00:00]]></wp:post_date><wp:post_date_gmt><![CDATA[2025-08-1${id} 02:00:00]]></wp:post_date_gmt>
<wp:post_name><![CDATA[${judul.toLowerCase().replace(/\W+/g, "-")}]]></wp:post_name><wp:status><![CDATA[publish]]></wp:status><wp:post_type><![CDATA[${jenis}]]></wp:post_type></item>`;
const berkas = `<?xml version="1.0" encoding="UTF-8" ?>
<rss version="2.0" xmlns:excerpt="http://wordpress.org/export/1.2/excerpt/" xmlns:content="http://purl.org/rss/1.0/modules/content/" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:wp="http://wordpress.org/export/1.2/">
<channel><title>Situs Lama</title><link>https://lama.contoh.test</link><wp:wxr_version>1.2</wp:wxr_version>
${butir(1, "Silaturahmi Nasional 2025", "post", "Lebih dari seratus anggota hadir.")}
${butir(2, "Bakti Sosial di Desa Contoh", "post", "Anggota membagikan paket sembako.")}
${butir(3, "Visi dan Misi", "page", "Menjadi tempat anggota saling menguatkan.")}
</channel></rss>`;

const alur: Alur = {
  peran: "divisi",
  async jalan({ page, buka, foto }) {
    const b = bantu(page);
    await buka("/website/import-wordpress");
    await page.locator("input[type=file]").setInputFiles({ name: "situs-lama.xml", mimeType: "text/xml", buffer: Buffer.from(berkas) });
    const ambil = b.nampak(page.getByRole("button", { name: /Ambil & Preview/ }));
    await foto("1-pilih-berkas", { tandai: [ambil] });
    await ambil.click();
    const mulai = b.nampak(page.getByRole("button", { name: /^Mulai Import/ }));
    await mulai.waitFor({ timeout: 20000 });
    await foto("2-periksa-isi", { tandai: [mulai] });
    await mulai.click();
    await b.teks("Import Selesai").waitFor({ timeout: 30000 });
    await foto("3-selesai");
  },
};
export default alur;
