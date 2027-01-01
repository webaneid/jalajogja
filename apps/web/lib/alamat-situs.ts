/** Alamat lengkap halaman platform (bukan halaman organisasi), untuk canonical dan sitemap. */
export const alamatSitus = (path: string) => `${process.env.NEXT_PUBLIC_APP_URL ?? "https://jalakarta.com"}${path}`;
