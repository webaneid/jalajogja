import Link from "next/link";
import { alamatPanduan } from "@/content/dokumentasi/daftar-isi";

/** Teks panduan: **tebal** dan [tulisan](slug-panduan) atau [tulisan](/halaman-situs). Selain itu tampil apa adanya. */
export function Teks({ children }: { children: string }) {
  return children.split(/(\*\*[^*]+\*\*|\[[^\]]+\]\(\/?[a-z0-9-]+\))/g).map((bagian, i) => {
    const tebal = bagian.match(/^\*\*(.+)\*\*$/);
    if (tebal) return <strong key={i} className="font-semibold text-foreground">{tebal[1]}</strong>;
    const tautan = bagian.match(/^\[(.+)\]\((.+)\)$/);
    if (tautan) return <Link key={i} href={tautan[2]!.startsWith("/") ? tautan[2]! : alamatPanduan(tautan[2]!)} className="text-primary underline underline-offset-4">{tautan[1]}</Link>;
    return bagian;
  });
}
