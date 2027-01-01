import type { Panduan } from "../../tipe";

export const kodeAktivasiAnggota: Panduan = {
  slug: "kode-aktivasi-anggota",
  judul: "Mengirim kode aktivasi",
  ringkasan: "Membantu anggota yang belum punya akun, atau lupa password, agar bisa masuk sendiri.",
  diperbarui: "2027-01-01",
  untuk: "Pengurus yang membantu anggota masuk ke akunnya.",
  akses: "**Owner**, **Ketua**, **Sekretaris**, atau pengurus lain yang diberi izin mengubah data Anggota.",
  kataKunci: ["aktivasi", "akun", "password", "reset", "lupa", "klaim", "tidak bisa login", "kode"],
  bagian: [
    {
      id: "cara-kerja",
      judul: "Cara kerjanya",
      teks: ["Anda hanya membuat kode sekali pakai. Anggota sendiri yang menentukan passwordnya, jadi Anda tidak perlu tahu passwordnya."],
    },
    {
      id: "buat-kode",
      judul: "Buat kodenya",
      langkah: [
        {
          judul: "Buka data anggotanya, klik **Edit**, lalu gulir ke bagian **Aktifkan akun login**.",
          teks: ["Kalau anggotanya sudah punya akun, judul bagian ini **Reset password**."],
          gambar: { berkas: "1-aktifkan-akun", alt: "Bagian Aktifkan akun login di bawah formulir Edit Anggota" },
        },
        {
          judul: "Klik **Kirim ke anggota**.",
          teks: [
            "Kode dikirim ke email atau WhatsApp yang tercatat di datanya. Pastikan kontaknya sudah benar.",
            "Kalau ia sudah punya akun, kode hanya dikirim ke email yang dipakainya untuk masuk.",
          ],
        },
        {
          judul: "Kalau kodenya tidak sampai, klik **Tampilkan kode**.",
          teks: [
            "Kirim kode dan alamatnya **langsung kepada orangnya**, jangan di grup. Kode hanya tampil sekali dan berlaku 24 jam.",
            "Tombol ini hanya ada untuk anggota yang belum punya akun.",
          ],
          gambar: { berkas: "2-kode-tampil", alt: "Kode aktivasi dan alamat aktivasi tampil di bawah tombol, isinya disamarkan" },
        },
      ],
    },
    {
      id: "sisi-anggota",
      judul: "Yang dilakukan anggota",
      langkah: [
        {
          judul: "Buka alamat yang dikirim, isi kode, lalu buat password.",
          teks: ["Password minimal 8 karakter. Kolom **Email** hanya diisi kalau emailnya belum terdaftar."],
          gambar: { berkas: "3-halaman-aktivasi", alt: "Halaman Aktivasi Akun berisi kolom kode aktivasi, email, dan password baru" },
        },
        {
          judul: "Klik **Simpan password**, lalu **Masuk**.",
          teks: ["Ingat email yang ditampilkan. Itulah yang dipakai untuk masuk."],
          gambar: { berkas: "4-berhasil", alt: "Pesan password sudah tersimpan dengan tombol Masuk" },
        },
      ],
    },
    {
      id: "masalah",
      judul: "Masalah yang sering muncul",
      masalah: [
        { masalah: "Muncul tulisan Kode gagal terkirim", solusi: "Email dan WhatsApp organisasi belum diatur atau sedang bermasalah. Sementara itu, pakai **Tampilkan kode**." },
        { masalah: "Kodenya ditolak", solusi: "Setiap kode baru membatalkan kode sebelumnya. Pastikan anggota memakai kode yang terakhir, atau buat kode baru." },
      ],
    },
  ],
};
