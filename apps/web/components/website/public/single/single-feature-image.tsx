type Props = {
  src?:      string | null;
  alt?:      string;
  children?: React.ReactNode;   // untuk produk — <ProductImageViewer> menggantikan <img> polos
};

// Wrapper full-bleed (tanpa px-4) untuk gambar fitur di shell mobile halaman single —
// satu-satunya elemen di halaman yang sengaja TIDAK pakai padding standar project (px-4),
// supaya gambar menyentuh tepi frame. Header situs tampil di atasnya seperti halaman lain.
export function SingleFeatureImage({ src, alt, children }: Props) {
  return (
    <div className="md:hidden relative w-full">
      {children ? (
        children
      ) : src ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={src} alt={alt ?? ""} className="w-full aspect-video object-cover" />
      ) : null}
    </div>
  );
}
