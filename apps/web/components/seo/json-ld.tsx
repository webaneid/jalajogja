import { serializeLd, type Ld } from "@/lib/structured-data";

/** Satu-satunya cara mencetak JSON-LD di halaman publik (escape lewat serializeLd). */
export function JsonLd({ data }: { data: (Ld | null | undefined)[] }) {
  return (
    <>
      {data.filter((d): d is Ld => !!d).map((d, i) => (
        <script key={i} type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeLd(d) }} />
      ))}
    </>
  );
}
