// Label organisasi dinamis untuk halaman register — menyesuaikan copy
// "Anggota IKPM Gontor" statis agar sesuai tipe tenant (cabang/marhalah/forum).

export type TenantOrgInfo = {
  name:           string;
  tenantType:     "cabang" | "marhalah" | "forum" | "pusat";
  marhalahYear:   number | null;
  marhalahPeriod: "awal" | "akhir" | null;
};

export type OrgLabels = {
  memberLabel:          string;  // judul pilihan jalur "anggota"
  memberDescription:    string;  // subtitle jalur "anggota"
  nonMemberLabel:       string;  // judul pilihan jalur "bukan anggota"
  nonMemberDescription: string;  // subtitle jalur "bukan anggota"
};

export function resolveOrgLabels(tenant: TenantOrgInfo): OrgLabels {
  // memberLabel juga dipakai sebagai lencana di /akun; judul pilihan jalur daftar ada di register-form.
  const period = tenant.marhalahYear === 1999 && tenant.marhalahPeriod
    ? ` (${tenant.marhalahPeriod === "awal" ? "Awal" : "Akhir"})`
    : "";
  const memberName = tenant.tenantType === "marhalah" && tenant.marhalahYear
    ? `Angkatan ${tenant.marhalahYear}${period}`
    : tenant.name;

  return {
    memberLabel:          `Anggota ${memberName}`,
    memberDescription:    `Saya alumni Pondok Modern Gontor / Anggota IKPM, ingin menjadi Anggota ${tenant.name}`,
    nonMemberLabel:       "Non Anggota IKPM Gontor",
    nonMemberDescription: `Saya masyarakat umum atau wali santri, ingin menggunakan layanan platform ${tenant.name}`,
  };
}
