// Aturan "Saran untuk Anda" — docs/rencana-sinergi-anggota.md § 9. Istilah = nama resmi kamus.

export type TermRule = { key: string; title: string; terms: string[] };

export const LEGALITY_RULE: TermRule = {
  key: "legalitas", title: "Urus badan hukum usaha", terms: ["Notaris", "Konsultasi Legal & Perizinan"],
};
export const WEBSITE_RULE: TermRule = { key: "website", title: "Buat website usaha", terms: ["Web Design"] };
export const PRODUCER_RULE = { key: "produsen", title: "Produsen di bidang Anda" };

export const PESANTREN_RULES: TermRule[] = [
  { key: "pesantren-pengadaan", title: "Pengadaan pokok pesantren",
    terms: ["Pasokan Beras/Sembako", "Seragam & Perlengkapan Santri", "Percetakan & ATK", "Pengadaan Komputer/Lab"] },
  { key: "pesantren-pengajar", title: "Pengajar dan pembina",
    terms: ["Guru Bahasa Arab", "Guru Bahasa Inggris", "Pengajar / Instruktur Vokasi", "Mentor / Pembina Santri"] },
  { key: "pesantren-legalitas", title: "Legalitas yayasan dan wakaf", terms: ["Notaris", "Konsultasi Legal & Perizinan"] },
  { key: "pesantren-pengembangan", title: "Pengembangan pesantren",
    terms: ["Web Design", "Kontraktor & Jasa Konstruksi", "Bahan Bangunan & Material", "Fasilitas Kesehatan & Klinik", "Alat Kesehatan & Sterilisasi"] },
];

export const RULE_KEYS = [LEGALITY_RULE.key, WEBSITE_RULE.key, PRODUCER_RULE.key, ...PESANTREN_RULES.map((r) => r.key)];

export const CULINARY_TERMS = ["Kuliner Modern & F&B", "Restoran & Rumah Makan"];
