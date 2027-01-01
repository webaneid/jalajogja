import type { Panduan } from "../../tipe";

export const berdonasi: Panduan = {
  slug: "berdonasi",
  judul: "Berdonasi",
  ringkasan: "Pilih program, pilih nominal, lalu transfer.",
  diperbarui: "2027-01-01",
  untuk: "Semua orang.",
  akses: "Tidak perlu akun.",
  kataKunci: ["infaq", "sedekah", "zakat", "wakaf", "donatur", "anonim"],
  bagian: [
    {
      id: "langkah",
      judul: "Cara berdonasi",
      langkah: [
        {
          judul: "Buka **Donasi**, lalu pilih programnya.",
          gambar: { berkas: "1-daftar-donasi", alt: "Daftar program donasi" },
        },
        {
          judul: "Pilih nominal atau ketik sendiri, isi nomor HP dan nama, lalu klik tombol **Donasi**.",
          teks: ["Di HP, ketuk bagian **Donasi Sekarang** di bawah layar untuk membuka formulirnya.", "Tidak ingin nama Anda terlihat? Centang **Sembunyikan nama (anonim)**."],
          gambar: { berkas: "2-pilih-nominal", alt: "Nominal dan data donatur terisi" },
        },
        {
          judul: "Kalau nomor Anda belum punya akun, pilih **Daftar Akun** atau **Lanjut Tanpa Akun**.",
          teks: ["Dengan akun, donasi Anda tersimpan di riwayat. Tanpa akun juga sah."],
          gambar: { berkas: "3-lanjut", alt: "Pilihan Daftar Akun atau Lanjut Tanpa Akun" },
        },
      ],
    },
    {
      id: "hasil",
      judul: "Hasilnya",
      teks: [
        "Tagihan donasi jadi. Transfer sesuai totalnya, lalu [kirim buktinya](konfirmasi-pembayaran). Donasi baru dihitung setelah pengurus memastikan uangnya masuk.",
      ],
      gambar: { berkas: "4-checkout", alt: "Tagihan donasi dengan tanda Menunggu Pembayaran" },
    },
  ],
};
