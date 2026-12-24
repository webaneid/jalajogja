// Tipe data peta sebaran — aman diimpor komponen client. Sengaja HANYA agregat: tidak ada ID/nama anggota.
export type PetaPoint = { id: number; name: string; lat: number; lng: number; count: number };

export type PetaLayer = {
  key:      "anggota" | "usaha" | "pesantren" | "profesional";
  label:    string;
  points:   PetaPoint[];
  unmapped: number; // wilayah kosong atau luar negeri
};
