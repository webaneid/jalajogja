// Panduan mendaftar Resend dengan domain sendiri, tampil di Pengaturan → Email saat Resend dipilih.
const A = ({ href, children }: { href: string; children: React.ReactNode }) => (
  <a href={href} target="_blank" rel="noopener noreferrer" className="font-medium text-primary underline">{children}</a>
);
const B = ({ children }: { children: React.ReactNode }) => <strong className="font-semibold text-foreground">{children}</strong>;

const FIELDS: [string, string][] = [
  ["Host", "smtp.resend.com (sudah terisi)"],
  ["Port", "465 (sudah terisi)"],
  ["Username", "resend (sudah terisi, jangan diganti dengan email Anda)"],
  ["API Key", "kunci re_… dari langkah 5. Bukan password Gmail atau akun Resend; masuk Resend lewat Google pun tidak masalah"],
  ["Nama Pengirim", "nama organisasi"],
  ["Email Pengirim", "wajib; alamat di domain yang sudah Verified, mis. noreply@domain-anda.or.id"],
];

export function ResendGuide({ defaultOpen }: { defaultOpen: boolean }) {
  const steps: [string, React.ReactNode][] = [
    ["Buat akun", <>Daftar di <A href="https://resend.com/signup">resend.com</A> dengan email resmi organisasi, bukan email pribadi, supaya akunnya tetap milik organisasi saat pengurus berganti.</>],
    ["Tambahkan domain", <>Buka <A href="https://resend.com/domains">Domains</A> → <B>Add Domain</B>, isi domain organisasi (mis. <code>domain-anda.or.id</code>).</>],
    ["Pasang record DNS", <>Salin persis record SPF dan DKIM yang ditampilkan Resend ke tempat DNS domain Anda dikelola (mis. Cloudflare; record CNAME harus <B>DNS only</B>). Jangan hapus record MX yang sudah ada. Tambahkan juga DMARC: tipe TXT, nama <code>_dmarc</code>, isi <code>v=DMARC1; p=none;</code></>],
    ["Verifikasi", <>Klik <B>Verify</B> dan tunggu statusnya <B>Verified</B>. Biasanya beberapa menit, kadang beberapa jam.</>],
    ["Buat API key", <>Buka <A href="https://resend.com/api-keys">API Keys</A> → <B>Create</B>, izin <B>Sending access</B> untuk domain itu. Kunci <code>re_…</code> hanya tampil sekali.</>],
    ["Isi form ini", <>Lihat tabel di bawah.</>],
    ["Simpan dan uji", <>Klik <B>Simpan</B>, lalu <B>Kirim Test Email</B>. Cek juga folder spam.</>],
  ];
  return (
    <details open={defaultOpen} className="rounded-lg border border-border text-sm">
      <summary className="cursor-pointer px-3 py-2.5 font-medium">Panduan mendaftar Resend dengan domain sendiri</summary>
      <div className="space-y-3 border-t border-border px-3 py-3">
        <ol className="list-decimal space-y-2 pl-5 text-muted-foreground">
          {steps.map(([title, body]) => <li key={title}><B>{title}.</B> {body}</li>)}
        </ol>
        <div className="divide-y divide-border rounded-md border border-border">
          {FIELDS.map(([name, value]) => (
            <div key={name} className="grid grid-cols-[110px_1fr] gap-2 px-3 py-2">
              <B>{name}</B><span className="text-muted-foreground">{value}</span>
            </div>
          ))}
        </div>
        <p className="text-xs text-muted-foreground">
          Alamat <code>noreply@</code> hanya untuk mengirim; Resend tidak membuatkan kotak masuk. API key bersifat rahasia,
          jangan dikirim lewat chat. Batas paket gratis bisa berubah, cek halaman harga Resend.
        </p>
      </div>
    </details>
  );
}
