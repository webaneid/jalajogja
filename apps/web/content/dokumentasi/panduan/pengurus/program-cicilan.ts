import type { Panduan } from "../../tipe";

export const programCicilan: Panduan = {
  slug: "program-cicilan",
  judul: "Membuka program cicilan",
  ringkasan: "Supaya tiket acara yang mahal bisa dibayar bertahap.",
  diperbarui: "2027-01-01",
  untuk: "Bendahara.",
  akses: "Ketua, Bendahara, atau pengurus dengan akses penuh ke Keuangan.",
  kataKunci: ["angsuran", "tabungan", "bertahap", "dp", "uang muka"],
  bagian: [
    {
      id: "langkah",
      judul: "Langkahnya",
      langkah: [
        {
          judul: "Buka **Keuangan → Billing → Cicilan**, lalu klik **Buat Program**.",
          gambar: { berkas: "1-buat-program", alt: "Tombol Buat Program" },
        },
        {
          judul: "Isi nama program, tiketnya, berapa kali cicilan, dan jaraknya, lalu klik **Simpan Program**.",
          gambar: { berkas: "2-isi-program", alt: "Formulir program cicilan" },
        },
        {
          judul: "Klik **Aktifkan**, lalu **Publish ke Publik**.",
          teks: ["Keduanya harus menyala. Kalau salah satu mati, peserta tidak melihat pilihan cicilan."],
          gambar: { berkas: "3-aktif-dan-tampil", alt: "Program yang aktif dan tampil di publik" },
        },
      ],
    },
    {
      id: "peserta",
      judul: "Yang dilihat peserta",
      teks: [
        "Setelah mendaftar acara, pilihan cicilan muncul di halaman tagihan peserta. Ia sendiri yang memilih mengubah tagihannya jadi cicilan. Langkah dari sisi peserta ada di [Membayar dengan cicilan](membayar-cicilan).",
      ],
      gambar: { berkas: "4-pilihan-peserta", alt: "Pilihan cicilan di halaman tagihan peserta" },
    },
  ],
};
