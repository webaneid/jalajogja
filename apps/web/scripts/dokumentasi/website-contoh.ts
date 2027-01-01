/** Artikel, kategori, dan halaman rekaan untuk panduan Website. */
import { createTenantDb } from "@jalajogja/db";
import { SLUG } from "./organisasi-contoh";
import { gambar } from "./konten-contoh";
import { isi } from "./kerja-contoh";

export async function isiWebsite() {
  const { db, schema } = createTenantDb(SLUG);
  const [berita] = await db.insert(schema.postCategories).values([
    { slug: "berita", name: "Berita" }, { slug: "kegiatan", name: "Kegiatan" },
  ]).returning({ id: schema.postCategories.id });
  const artikel = [
    ["Silaturahmi Syawal dihadiri 120 anggota", "orang", "#0f766e", "Anggota dari berbagai kota berkumpul dan saling mengenalkan usahanya."],
    ["Kelas usaha angkatan pertama selesai", "buku", "#1d4ed8", "Tiga puluh empat anggota belajar menghitung modal dan harga jual."],
    ["Beasiswa untuk dua belas putra-putri anggota", "gedung", "#9f1239", "Bantuan pendidikan disalurkan langsung ke sekolah."],
  ] as const;
  for (const [i, [title, bentuk, warna, excerpt]] of artikel.entries()) {
    const { path } = await gambar(SLUG, `artikel-${bentuk}`, bentuk, warna, 1200, 675);
    const [m] = await db.insert(schema.media).values({ filename: `artikel-${bentuk}.png`, originalName: `${bentuk}-artikel.png`, mimeType: "image/png", size: 20000, path, module: "website" }).returning({ id: schema.media.id });
    await db.insert(schema.posts).values({
      slug: title.toLowerCase().replace(/\W+/g, "-"), title, excerpt, content: isi(excerpt, "Terima kasih kepada semua yang telah membantu."),
      coverId: m!.id, categoryId: berita!.id, status: "published", publishedAt: new Date(Date.now() - (i + 2) * 86_400_000),
    });
  }
  const [beranda] = await db.insert(schema.pages).values({ slug: "tentang-kami", title: "Tentang Kami", status: "published", publishedAt: new Date(), content: isi("Forum Contoh Nusantara adalah tempat anggota saling mengenal dan bekerja sama.") }).returning({ id: schema.pages.id });
  return { halaman: [beranda!.id] };
}
export default isiWebsite;
