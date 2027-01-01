import type { Panduan } from "../../tipe";

export const membayarCicilan: Panduan = {
  slug: "membayar-cicilan",
  judul: "Membayar dengan cicilan",
  ringkasan: "Tiket acara tertentu boleh dibayar bertahap. Anda sendiri yang memilihnya dari halaman tagihan.",
  diperbarui: "2027-01-01",
  untuk: "Peserta acara yang tagihannya boleh dicicil.",
  akses: "Halaman tagihan terbuka. Alamatnya ada di pesan yang Anda terima, atau buka dari [riwayat transaksi](riwayat-transaksi).",
  kataKunci: ["cicilan", "angsuran", "termin", "bertahap", "nyicil", "tiket"],
  bagian: [
    {
      id: "mulai",
      judul: "Mengubah tagihan jadi cicilan",
      langkah: [
        {
          judul: "Buka tagihannya, lalu klik **Ubah jadi Cicilan**.",
          teks: ["Kotak ini hanya muncul kalau pengurus membuka cicilan untuk tiket Anda."],
          gambar: { berkas: "1-pilihan-cicilan", alt: "Tagihan dengan kotak Tersedia Cicilan dan tombol Ubah jadi Cicilan" },
        },
        {
          judul: "Baca jumlah cicilannya, lalu klik **Ya, Ubah jadi Cicilan**.",
          teks: ["Total tagihan tidak bertambah, hanya dibagi."],
          gambar: { berkas: "2-setuju", alt: "Pertanyaan sebelum tagihan diubah jadi cicilan" },
        },
        {
          judul: "Lihat **Jadwal Cicilan**: tanggal dan jumlah setiap termin.",
          gambar: { berkas: "3-jadwal", alt: "Jadwal cicilan berisi tiga termin" },
        },
      ],
    },
    {
      id: "bayar",
      judul: "Membayar satu termin",
      langkah: [
        {
          judul: "Transfer sebesar angka **Transfer** di termin yang berwarna.",
          teks: ["Angka itu sudah termasuk kode unik, supaya pengurus mengenali uang Anda. Setiap termin punya kode sendiri."],
        },
        {
          judul: "Klik **Konfirmasi Pembayaran**, isi bank dan tanggal, lalu unggah buktinya.",
          teks: ["Nominalnya sudah terisi sesuai termin. Cara lengkapnya ada di [Membayar dan mengirim bukti](konfirmasi-pembayaran)."],
          gambar: { berkas: "4-konfirmasi", alt: "Formulir konfirmasi dengan nominal termin pertama" },
        },
      ],
    },
    {
      id: "hasil",
      judul: "Hasilnya",
      teks: [
        "Setelah pengurus memeriksa, termin itu bertanda **Lunas** dan termin berikutnya siap dibayar. Ulangi sampai semuanya lunas.",
      ],
      gambar: { berkas: "5-termin-lunas", alt: "Jadwal cicilan dengan termin pertama lunas" },
    },
    {
      id: "masalah",
      judul: "Masalah yang sering muncul",
      masalah: [
        { masalah: "Tidak ada pilihan cicilan", solusi: "Tiket itu memang tidak dibuka untuk cicilan, atau tagihannya sudah lunas. Tanyakan kepada pengurus." },
        { masalah: "Ingin melunasi lebih cepat", solusi: "Boleh. Transfer lebih besar, lalu ubah nominalnya di formulir konfirmasi. Kelebihannya dihitung untuk termin berikutnya." },
        { masalah: "Tombol konfirmasi tidak ada", solusi: "Pembayaran sebelumnya masih diperiksa. Tunggu sampai selesai." },
        { masalah: "Muncul tanda Terlambat", solusi: "Tanggal termin itu sudah lewat. Segera bayar, atau hubungi pengurus kalau ada kendala." },
      ],
    },
  ],
};
