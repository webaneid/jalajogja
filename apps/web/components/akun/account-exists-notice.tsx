import { toWaDigits } from "@/lib/phone";

/** Tombol WhatsApp ke admin tenant dengan pesan terisi (nama + email pendaftar). */
export function AdminHelpButton({ adminWa, name, email }: { adminWa?: string | null; name?: string; email?: string }) {
  if (!adminWa) return null;
  const text = `Saya kesulitan untuk login, mohon di cek atasnama ${name?.trim() || "-"} email: ${email?.trim() || "-"} apakah bisa di cek email dan nomor HP yang benar.`;
  return (
    <a href={`https://wa.me/${toWaDigits(adminWa)}?text=${encodeURIComponent(text)}`} target="_blank" rel="noreferrer"
      className="btn btn-outline-dark btn-sm">Hubungi Admin (WhatsApp)</a>
  );
}

/** Akun sudah ada: katakan tidak perlu daftar lagi, lalu beri jalan masuk dan bantuan admin. */
export function AccountExistsNotice({ slug, message, adminWa, name, email, children }: {
  slug: string; message: string; adminWa?: string | null; name?: string; email?: string;
  /** Isian login di tempat; bila ada, tombol Login tidak ditampilkan */
  children?: React.ReactNode;
}) {
  return (
    <div role="alert" className="space-y-3 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
      <p className="font-medium">{message}</p>
      {children && <div className="rounded-lg border border-border bg-background p-3 text-foreground">{children}</div>}
      <div className="flex flex-wrap gap-2">
        {!children && <a href={`/${slug}/login`} className="btn btn-primary btn-sm">Login</a>}
        {!children && <a href={`/${slug}/forgot-password`} className="btn btn-outline-dark btn-sm">Lupa password</a>}
        <AdminHelpButton adminWa={adminWa} name={name} email={email} />
      </div>
    </div>
  );
}
