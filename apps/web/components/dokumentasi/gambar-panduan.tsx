"use client";

import { useRef } from "react";
import { X, ZoomIn } from "lucide-react";

type Ukuran = [lebar: number, tinggi: number];

/** Screenshot panduan: versi HP di layar kecil, klik untuk memperbesar. */
export function GambarPanduan({ dasar, alt, layar, hp }: { dasar: string; alt: string; layar: Ukuran; hp?: Ukuran }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const isi = (kelas: string) => (
    <picture>
      {hp && <source media="(max-width: 639px)" srcSet={`${dasar}-hp.webp`} width={hp[0]} height={hp[1]} />}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={`${dasar}.webp`} width={layar[0]} height={layar[1]} alt={alt} loading="lazy" className={kelas} />
    </picture>
  );

  return (
    <>
      <button
        type="button"
        onClick={() => dialog.current?.showModal()}
        aria-label={`Perbesar gambar: ${alt}`}
        className="group relative mx-auto mt-4 block w-full max-w-[390px] cursor-zoom-in overflow-hidden rounded-lg border border-border bg-muted sm:max-w-none"
      >
        {isi("h-auto w-full")}
        <span className="absolute right-2 top-2 rounded-md bg-background/90 p-1.5 text-foreground shadow-sm sm:opacity-0 sm:transition-opacity sm:group-hover:opacity-100 sm:group-focus-visible:opacity-100">
          <ZoomIn className="h-4 w-4" />
        </span>
      </button>
      <dialog
        ref={dialog}
        aria-label={alt}
        onClick={() => dialog.current?.close()}
        className="m-auto max-h-[95dvh] max-w-[96vw] cursor-zoom-out overflow-auto rounded-lg bg-background p-0 backdrop:bg-black/70"
      >
        <button type="button" aria-label="Tutup gambar" className="fixed right-4 top-4 rounded-full border border-border bg-background p-2 text-foreground shadow">
          <X className="h-5 w-5" />
        </button>
        {isi("h-auto w-auto max-w-full")}
      </dialog>
    </>
  );
}
