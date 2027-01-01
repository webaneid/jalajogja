import type { Metadata } from "next";
import { getPlatformIdentity } from "@/lib/platform-account.server";

export const metadata: Metadata = { title: "Kebijakan Privasi" };

export default async function PrivacyPage() {
  const { name, email } = await getPlatformIdentity();
  const sections: [string, string][] = [
    ["Data yang dikumpulkan", `Saat mendaftar di ${name}: nama, email, nomor WhatsApp, dan data keanggotaan yang Anda isi. Saat mendaftarkan organisasi: dokumen pendukung.`],
    ["Untuk apa", "Untuk membuat akun, memverifikasi keanggotaan dan organisasi, menjalankan layanan, dan mengirim pemberitahuan."],
    ["Siapa yang bisa melihat", "Pengurus organisasi hanya melihat data yang berkaitan dengan organisasinya. Dokumen pendaftaran hanya dibuka pengelola platform. Data tidak dijual kepada pihak lain."],
    ["Pihak ketiga", "Layanan pendukung seperti pengiriman email, masuk dengan Google, dan pemeriksaan anti-spam dapat memproses data seperlunya."],
    ["Keamanan", "Kata sandi disimpan dalam bentuk teracak satu arah. Akses data dibatasi menurut peran."],
    ["Hak Anda", "Anda dapat memperbarui data Anda, atau meminta penghapusan akun lewat kontak di bawah. Sebagian catatan transaksi dapat tetap disimpan bila diwajibkan."],
  ];
  return (
    <article className="mx-auto max-w-2xl space-y-6 px-4 py-12">
      <h1 className="text-3xl font-bold">Kebijakan Privasi</h1>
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
