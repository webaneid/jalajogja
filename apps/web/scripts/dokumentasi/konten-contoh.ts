/** Isi website organisasi contoh: toko, donasi, qurban, event, rekening, pengumuman. Seluruhnya rekaan. */
import { sql } from "drizzle-orm";
import sharp from "sharp";
import { db, memberProfessionals, memberOwnedPesantren, contacts, addresses, tenantAddonInstallations, upsertSetting, upsertSettings, type createTenantDb } from "@jalajogja/db";
import { publicUrl, uploadFile } from "@/lib/minio";

const LUKISAN = {
  kaus: `<path d="M300 220 L230 260 L180 370 L250 405 L275 360 L275 620 L525 620 L525 360 L550 405 L620 370 L570 260 L500 220 Q400 300 300 220Z" fill="#fff"/>`,
  botol: `<rect x="350" y="170" width="100" height="60" rx="10" fill="#fff"/><path d="M330 240 H470 Q520 290 520 360 V590 Q520 630 480 630 H320 Q280 630 280 590 V360 Q280 290 330 240Z" fill="#fff"/><rect x="310" y="400" width="180" height="130" rx="10" fill="#d97706"/>`,
  buku: `<path d="M400 270 Q300 210 180 240 V580 Q300 550 400 610 Q500 550 620 580 V240 Q500 210 400 270Z" fill="#fff"/><path d="M400 270 V610" stroke="#94a3b8" stroke-width="8"/>`,
  tangan: `<path d="M400 560 C220 440 220 290 320 280 C370 276 400 330 400 330 C400 330 430 276 480 280 C580 290 580 440 400 560Z" fill="#fff"/>`,
  domba: `<ellipse cx="410" cy="410" rx="170" ry="115" fill="#fff"/><circle cx="235" cy="350" r="62" fill="#334155"/><rect x="300" y="500" width="28" height="110" fill="#334155"/><rect x="490" y="500" width="28" height="110" fill="#334155"/>`,
  orang: `<circle cx="280" cy="330" r="60" fill="#fff"/><circle cx="520" cy="330" r="60" fill="#fff"/><circle cx="400" cy="290" r="70" fill="#fff"/><path d="M180 590 Q280 380 380 590Z M420 590 Q520 380 620 590Z M280 610 Q400 350 520 610Z" fill="#fff"/>`,
  gedung: `<path d="M200 380 L400 230 L600 380Z" fill="#fff"/><rect x="230" y="395" width="340" height="215" fill="#fff"/><rect x="365" y="480" width="70" height="130" fill="#334155"/>`,
} as const;

/** Gambar sederhana tanpa foto orang atau merek sungguhan. */
export async function gambar(slug: string, nama: string, bentuk: keyof typeof LUKISAN, warna: string, lebar = 800, tinggi = 800) {
  const path = `general/contoh-${nama}.png`;
  await uploadFile(slug, path, await sharp(Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${lebar}" height="${tinggi}"><rect width="100%" height="100%" fill="${warna}"/><svg viewBox="100 130 600 560" width="100%" height="100%">${LUKISAN[bentuk]}</svg></svg>`)).png().toBuffer(), "image/png");
  return { path, url: publicUrl(slug, path) };
}

/** Berkas gambar untuk dicoba diunggah lewat form. */
export async function fotoContoh(nama: string, warna: string, lebar: number, tinggi: number) {
  const buffer = await sharp(Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${lebar}" height="${tinggi}"><rect width="100%" height="100%" fill="${warna}"/><text x="50%" y="54%" text-anchor="middle" font-family="Helvetica" font-weight="700" font-size="${Math.round(Math.min(lebar / (nama.length * 0.7), tinggi / 2))}" fill="#fff">${nama}</text></svg>`)).png().toBuffer();
  return { name: `${nama.toLowerCase().replaceAll(" ", "-")}.png`, mimeType: "image/png", buffer };
}

/** Isi editor (format Tiptap). */
const teks = (...paragraf: string[]) => JSON.stringify({ type: "doc", content: paragraf.map((text) => ({ type: "paragraph", content: [{ type: "text", text }] })) });
const hari = (n: number, jam: number) => { const d = new Date(Date.now() + n * 86_400_000); d.setUTCHours(jam - 7, 0, 0, 0); return d; };

export async function isiKonten(slug: string, tenantId: string, tc: ReturnType<typeof createTenantDb>, id: Record<string, string>, tempat: { provinceId: number; regencyId: number; districtId: number }) {
  const { db: tdb, schema: s } = tc;
  const media = async (nama: string, bentuk: keyof typeof LUKISAN, warna: string) => {
    const g = await gambar(slug, nama, bentuk, warna, 1200, 675);
    const [m] = await tdb.insert(s.media).values({ filename: `contoh-${nama}.png`, originalName: `${nama}.png`, mimeType: "image/png", size: 20_000, path: g.path, altText: nama }).returning({ id: s.media.id });
    return m!.id;
  };

  await upsertSettings(tc, "display", { primary_color: "#0f5f4c", secondary_color: "#b45309", font: "Inter", heading_font: "Inter" });
  await upsertSettings(tc, "contact", { contact_email: "sekretariat@contoh.test", contact_phone: "+6281200000999" });
  await upsertSetting(tc, "nav_menu", "website", [["Beranda", ""], ["Agenda", "/agenda"], ["Produk", "/produk"], ["Donasi", "/campaign"], ["Anggota", "/anggota"], ["Usaha", "/usaha"]]
    .map(([label, href], order) => ({ id: `contoh-${order}`, label, href: `/${slug}${href}`, order, external: false })));
  await upsertSettings(tc, "payment", {
    bank_accounts: [{ id: "bank-contoh", bankName: "Bank Contoh", accountNumber: "1234567890", accountName: "Forum Contoh Nusantara", categories: ["general"] }],
    unique_code_enabled: true,
  });
  await upsertSettings(tc, "toko", {
    mitra_enabled: true, mitra_max_products: 20, min_komisi_mitra: 10, toko_description: "Toko resmi Forum Contoh Nusantara.", toko_whatsapp: "+6281200000999",
    pickup_enabled: true, pickup_location_name: "Sekretariat Forum", pickup_address: "Jl. Contoh No. 1, Ponorogo",
  });
  // Pesan ke penampung lokal saja (lihat penampung-pesan.ts)
  await upsertSetting(tc, "whatsapp_config", "notif", {
    device_id: slug, phone_number: "6281200000999", verified: true,
    notifications: { otp_register: true, otp_reset_password: true, otp_login: true, otp_checkout_verify: true },
  });

  // Toko
  const [asal] = await db.execute(sql`SELECT id FROM public.ro_destinations WHERE city_name = 'SLEMAN' ORDER BY id LIMIT 1`) as unknown as { id: number }[];
  const [kurir] = await db.execute(sql`SELECT id FROM public.addons WHERE slug = 'rajaongkir'`) as unknown as { id: string }[];
  if (asal && kurir) {
    await db.insert(tenantAddonInstallations).values({ tenantId, addonId: kurir.id, status: "active", config: { couriers: ["jne", "jnt"] } });
    await tdb.insert(s.shippingOrigins).values({ label: "Gudang Utama", detail: "Jl. Contoh No. 1", destinationId: asal.id, isDefault: true });
  }
  const [kategori] = await tdb.insert(s.productCategories).values([{ slug: "pakaian", name: "Pakaian" }, { slug: "makanan", name: "Makanan" }, { slug: "buku", name: "Buku" }]).returning({ id: s.productCategories.id });
  const foto = async (nama: string, bentuk: keyof typeof LUKISAN, warna: string) => [{ id: nama, url: (await gambar(slug, nama, bentuk, warna)).url, variants: null, alt: nama, order: 0 }];
  const [kaus] = await tdb.insert(s.products).values([
    { slug: "kaus-forum", name: "Kaus Forum", description: teks("Kaus katun tebal dengan logo forum. Tersedia ukuran M, L, dan XL."), price: "70000", publicPrice: "110000", memberPrice: "95000", stock: 0,
      images: await foto("kaus", "kaus", "#0f766e"), status: "active", categoryId: kategori!.id, productType: "variable", attributeGroups: [{ name: "Ukuran", values: ["M", "L", "XL"] }], weightGram: 250 },
    { slug: "madu-hutan", name: "Madu Hutan 500 ml", description: teks("Madu hutan asli kemasan botol 500 ml."), price: "60000", publicPrice: "90000", memberPrice: "80000", stock: 40,
      images: await foto("madu", "botol", "#f59e0b"), status: "active", weightGram: 700 },
    { slug: "buku-catatan-alumni", name: "Buku Catatan Alumni", description: teks("Buku catatan 160 halaman dengan sampul tebal."), price: "30000", publicPrice: "50000", stock: 60,
      images: await foto("buku", "buku", "#1d4ed8"), status: "active", weightGram: 300 },
  ]).returning({ id: s.products.id });
  await tdb.insert(s.productVariations).values(["M", "L", "XL"].map((u) => ({ productId: kaus!.id, stock: 15, attributeCombo: { Ukuran: u } })));
  await tdb.insert(s.vouchers).values({ code: "HEMAT10", name: "Diskon 10%", discountType: "percentage", discountValue: "10", targetType: "product" });

  // Donasi dan qurban
  await tdb.insert(s.campaigns).values({
    slug: "beasiswa-santri", title: "Beasiswa Santri Berprestasi", description: teks("Bantu biaya sekolah 50 santri selama satu tahun.", "Laporan penyaluran diterbitkan setiap bulan."),
    targetAmount: "50000000", status: "active", coverId: await media("beasiswa", "tangan", "#be123c"),
  });
  const [qurban] = await tdb.insert(s.campaigns).values({
    slug: "qurban-bersama", title: "Qurban Bersama", description: teks("Hewan disembelih dan dibagikan di desa binaan."), campaignType: "qurban", status: "active", coverId: await media("qurban", "domba", "#4d7c0f"),
  }).returning({ id: s.campaigns.id });
  await tdb.insert(s.qurbanAnimals).values([
    { campaignId: qurban!.id, animalType: "domba", price: "2500000", stock: 20 },
    { campaignId: qurban!.id, animalType: "sapi", price: "22400000", stock: 5, split: 7 },
  ]);

  // Event
  const [temu, kelas] = await tdb.insert(s.events).values([
    { slug: "silaturahmi-nasional", title: "Silaturahmi Nasional", description: teks("Pertemuan tahunan seluruh anggota dan keluarga."), status: "published", startsAt: hari(45, 8), endsAt: hari(45, 15),
      location: "Aula Contoh", locationDetail: "Jl. Contoh No. 10, Ponorogo", organizerName: "Forum Contoh Nusantara", coverId: await media("silaturahmi", "orang", "#7c3aed") },
    { slug: "kelas-usaha-daring", title: "Kelas Usaha Daring", description: teks("Belajar menyusun rencana usaha bersama anggota."), status: "published", eventType: "online", startsAt: hari(20, 19), endsAt: hari(20, 21),
      onlineLink: "https://contoh.test/ruang", organizerName: "Divisi Usaha", coverId: await media("kelas", "buku", "#0369a1") },
  ]).returning({ id: s.events.id });
  await tdb.insert(s.eventTickets).values([
    { eventId: temu!.id, name: "Tiket Umum", description: "Makan siang dan map acara", price: "150000", quota: 200, sortOrder: 0 },
    { eventId: temu!.id, name: "Tiket Anggota", description: "Khusus anggota forum", price: "100000", quota: 100, sortOrder: 1, requiresMembership: true },
    { eventId: kelas!.id, name: "Tiket Gratis", price: "0", quota: 100 },
  ]);

  const [judul1, judul2] = ["Pendaftaran Silaturahmi Nasional dibuka", "Jadwal libur sekretariat"];
  await tdb.insert(s.announcements).values([
    { slug: "silaturahmi-dibuka", title: judul1!, excerpt: "Kuota 200 orang. Daftar sebelum penuh.", content: teks("Pendaftaran sudah dibuka di halaman Agenda. Kuota terbatas untuk 200 orang."), status: "published", audience: "public", publishedAt: new Date() },
    { slug: "libur-sekretariat", title: judul2!, excerpt: "Sekretariat tutup dua hari.", content: teks("Sekretariat tutup hari Sabtu dan Ahad."), status: "published", audience: "members", publishedAt: new Date(Date.now() - 86_400_000) },
  ]);

  // Direktori: satu profesional dan satu pesantren
  const kontak = async (nomor: string, email: string) => (await db.insert(contacts).values({ phone: nomor, whatsapp: nomor, email, isWhatsappPublic: true }).returning({ id: contacts.id }))[0]!.id;
  const alamat = async (label: "profesional" | "kantor") => (await db.insert(addresses).values({ label, detail: "Jl. Contoh No. 3", ...tempat }).returning({ id: addresses.id }))[0]!.id;
  await db.insert(memberProfessionals).values({
    memberId: id["Khadijah Amalia"]!, title: "dr.", professionCategory: "Kesehatan", professionType: "Dokter Umum", description: "Melayani konsultasi kesehatan keluarga.", institution: "Klinik Contoh",
    contactId: await kontak("+6281200000901", "klinik@contoh.test"), addressId: await alamat("profesional"), coverUrl: (await gambar(slug, "klinik", "gedung", "#0891b2")).url, offersService: true, employmentType: "Praktik Mandiri", startYear: 2015, offeredTags: ["Konsultasi kesehatan"], neededTags: ["Katering"],
  });
  await db.insert(memberOwnedPesantren).values({
    memberId: id["Umar Hidayat"]!, name: "Pesantren Contoh Madani", tahunBerdiri: 2008, luasArea: "2 hektare", namaPimpinan: "Umar Hidayat", kurikulum: "KMI Gontor", jenisPondok: "Wakaf", modelPendidikan: "KMI dan Tahfidz", kategoriSantri: "Putra dan Putri",
    santriPutra: 120, santriPutri: 140, asatidz: 15, asatidzah: 18, contactId: await kontak("+6281200000902", "pesantren@contoh.test"), addressId: await alamat("kantor"), coverUrl: (await gambar(slug, "pesantren", "gedung", "#15803d")).url,
  });
}
