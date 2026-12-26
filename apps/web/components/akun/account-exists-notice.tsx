/** Akun sudah ada: katakan tidak perlu daftar lagi, lalu beri dua jalan masuk. */
export function AccountExistsNotice({ slug, message }: { slug: string; message: string }) {
  return (
    <div role="alert" className="space-y-3 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
      <p className="font-medium">{message}</p>
      <div className="flex flex-wrap gap-2">
        <a href={`/${slug}/login`} className="btn btn-primary btn-sm">Login</a>
        <a href={`/${slug}/forgot-password`} className="btn btn-outline-dark btn-sm">Lupa password</a>
      </div>
    </div>
  );
}
