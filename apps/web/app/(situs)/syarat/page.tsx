import type { Metadata } from "next";
import { getPlatformIdentity } from "@/lib/platform-account.server";

export const metadata: Metadata = { title: "Syarat Layanan" };

export default async function TermsPage() {
  const { name, email } = await getPlatformIdentity();
  const sections: [string, string][] = [
    ["Layanan", `${name} adalah platform untuk organisasi IKPM Gontor: PC IKPM, forum, dan marhalah.`],
    ["Siapa yang boleh memakai", "Pendaftaran organisasi hanya untuk perwakilan yang sah. Pengelola memeriksa setiap pengajuan dan berhak menerima, meminta perbaikan, atau menolaknya."],
    ["Akun", "Anda bertanggung jawab menjaga kata sandi dan atas kegiatan yang dilakukan lewat akun Anda. Isi data dengan benar."],
    ["Tanggung jawab organisasi", "Organisasi bertanggung jawab atas isi website, data anggota yang dikelolanya, transaksi, dan kepatuhan pada hukum yang berlaku. Data anggota hanya dipakai untuk keperluan organisasi."],
    ["Yang dilarang", "Memalsukan identitas atau dokumen, menyalahgunakan data orang lain, mengunggah konten yang melanggar hukum, dan mengganggu layanan."],
    ["Penangguhan", "Akun atau organisasi yang melanggar ketentuan dapat ditangguhkan."],
    ["Biaya", "Biaya, bila diberlakukan, akan diberitahukan sebelum ditagihkan."],
    ["Perubahan", "Ketentuan ini dapat diperbarui. Perubahan penting akan diberitahukan lewat email."],
  ];
  return (
    <article className="mx-auto max-w-2xl space-y-6 px-4 py-12">
      <h1 className="text-3xl font-bold">Syarat Layanan</h1>
      {sections.map(([title, text]) => (
        <section key={title} className="space-y-1">
          <h2 className="font-semibold">{title}</h2>
          <p className="text-sm leading-relaxed text-muted-foreground">{text}</p>
        </section>
      ))}
      <p className="text-sm text-muted-foreground">Pertanyaan: {email ? <a href={`mailto:${email}`} className="underline">{email}</a> : "hubungi pengelola"}.</p>
    </article>
  );
}
