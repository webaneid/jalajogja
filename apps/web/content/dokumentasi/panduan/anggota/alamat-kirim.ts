import type { Panduan } from "../../tipe";

export const alamatKirim: Panduan = {
  slug: "alamat-kirim",
  judul: "Menyimpan alamat kirim",
  ringkasan: "Simpan alamat sekali, lalu tinggal pilih setiap kali belanja.",
  diperbarui: "2027-01-01",
  untuk: "Semua pemilik akun yang sering belanja.",
  akses: "Anda sudah masuk ke akun.",
  kataKunci: ["alamat rumah", "pengiriman", "ongkir", "kurir", "buku alamat"],
  bagian: [
    {
      id: "langkah",
      judul: "Cara menambah alamat",
      langkah: [
        {
          judul: "Buka **Alamat Kirim**, lalu klik **Tambah Alamat**.",
          gambar: { berkas: "1-tambah", alt: "Halaman Alamat Kirim yang masih kosong dengan tombol Tambah Alamat ditandai" },
        },
        {
          judul: "Isi nama alamat, penerima, dan nomor HP. Lalu ketik nama kelurahan dan **pilih dari daftar**.",
          teks: ["Ongkos kirim dihitung dari pilihan ini, jadi pastikan kelurahan dan kecamatannya benar."],
          gambar: { berkas: "2-lokasi", alt: "Pilihan kelurahan Condong Catur muncul di bawah kolom lokasi dan ditandai" },
        },
        {
          judul: "Tulis alamat lengkapnya, lalu klik **Simpan**.",
          teks: ["Tambahkan patokan supaya kurir mudah menemukan rumah Anda."],
          gambar: { berkas: "3-simpan", alt: "Formulir alamat lengkap dengan tombol Simpan ditandai" },
        },
      ],
    },
    {
      id: "hasil",
      judul: "Hasilnya",
      teks: [
        "Alamat tersimpan dan bisa dipilih saat belanja. Alamat bertanda **Utama** dipilih otomatis.",
        "Alamat ini tidak tampil di website. Penjual baru melihatnya saat Anda memesan.",
      ],
      gambar: { berkas: "4-tersimpan", alt: "Alamat Rumah bertanda Utama dengan tombol Ubah dan Hapus" },
    },
  ],
};
