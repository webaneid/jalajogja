// Label bersama pengajuan organisasi (dipakai situs dan platform)
export const TYPE_LABELS = { cabang: "PC IKPM (Cabang)", forum: "Forum", marhalah: "Marhalah (Angkatan)" } as const;
export type ApplicationType = keyof typeof TYPE_LABELS;

export const STATUS_LABELS = {
  menunggu: "Menunggu pemeriksaan", perbaikan: "Perlu diperbaiki", diproses: "Sedang diproses",
  ditolak: "Ditolak", disetujui: "Disetujui",
} as const;

export const STATUS_STYLE = {
  menunggu: "bg-amber-100 text-amber-800", perbaikan: "bg-orange-100 text-orange-800", diproses: "bg-blue-100 text-blue-800",
  ditolak: "bg-red-100 text-red-800", disetujui: "bg-green-100 text-green-800",
} as const;

export const MARHALAH_LETTER = `SURAT PERNYATAAN PERWAKILAN MARHALAH

Yang bertanda tangan di bawah ini:
Nama            :
Stambuk         :
Jabatan         : Ketua Marhalah ........ (tahun lulus KMI)
Nomor WhatsApp  :

dengan ini menyatakan bahwa:
Nama            :
Stambuk         :
Jabatan         :
Email           :
Nomor WhatsApp  :

adalah perwakilan resmi Marhalah ........ untuk mendaftarkan dan mengelola
organisasi kami di platform Jalakarta (jalakarta.com).

Kami menyatakan bahwa:
1. Data di atas benar dan dapat dipertanggungjawabkan.
2. Perwakilan tersebut bertindak atas nama marhalah, dan data anggota hanya
   dipakai untuk keperluan organisasi.
3. Apabila perwakilan berganti, kami akan memberitahukannya kepada pengelola
   Jalakarta.

................, ................ 20....

Yang menyatakan,                    Perwakilan yang ditunjuk,
Ketua Marhalah


(..........................)        (..........................)
Stambuk:                            Stambuk:

Bila pemohon adalah Ketua Marhalah sendiri, sekretaris atau pengurus lain
ikut menandatangani sebagai saksi.`;
