// Judul untuk layout DESKTOP pada halaman yang punya layout HP terpisah. Satu halaman = satu <h1>,
// dan <h1> itu ada di layout HP (Google mengindeks versi HP). Di desktop layout HP `display:none`
// (tidak dibaca pembaca layar), jadi role="heading" ini satu-satunya judul level 1 yang terbaca.
export function DesktopTitle({ className, children }: { className?: string; children: React.ReactNode }) {
  return <div role="heading" aria-level={1} className={className}>{children}</div>;
}
