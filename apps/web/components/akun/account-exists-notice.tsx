/** Akun sudah ada: jelaskan kenapa tidak bisa daftar lagi, lalu beri dua jalan keluar. */
export function AccountExistsNotice({ slug }: { slug: string }) {
  return (
    <div role="alert" className="space-y-3 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
      <div className="space-y-1">
        <p className="font-semibold">Anda sudah punya akun</p>
        <p>
          Email atau nomor HP ini sudah terdaftar, mungkin saat mendaftar di organisasi IKPM lain.
          Satu akun berlaku untuk semuanya, jadi tidak perlu daftar lagi.
        </p>
      </div>
      <div className="flex flex-wrap gap-2">
        <a href={`/${slug}/login`} className="btn btn-primary btn-sm">Masuk</a>
        <a href={`/${slug}/forgot-password`} className="btn btn-outline-dark btn-sm">Lupa password</a>
      </div>
    </div>
  );
}
