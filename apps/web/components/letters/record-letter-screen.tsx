// Halaman buat/edit surat yang dicatat — dipakai rute masuk/new, masuk/lama, keluar/lama, dan kedua edit.
import { asc, eq } from "drizzle-orm";
import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import { createTenantDb, getSettings } from "@jalajogja/db";
import { RecordLetterForm, type RecordLetterValues } from "@/components/letters/record-letter-form";

export async function RecordLetterScreen({ slug, direction, isArchive, letterId, initial }: {
  slug: string; direction: "incoming" | "outgoing"; isArchive: boolean;
  letterId?: string; initial?: Partial<RecordLetterValues>;
}) {
  const tenant = createTenantDb(slug);
  const { db, schema } = tenant;
  const [types, contacts, general] = await Promise.all([
    db.select({ id: schema.letterTypes.id, name: schema.letterTypes.name, active: schema.letterTypes.isActive })
      .from(schema.letterTypes).orderBy(asc(schema.letterTypes.sortOrder), asc(schema.letterTypes.name)),
    db.select({
      id: schema.letterContacts.id, name: schema.letterContacts.name, title: schema.letterContacts.title,
      organization: schema.letterContacts.organization, address: schema.letterContacts.addressDetail,
      phone: schema.letterContacts.phone, email: schema.letterContacts.email,
    }).from(schema.letterContacts).orderBy(asc(schema.letterContacts.name)),
    getSettings(tenant, "general"),
  ]);
  const folder = direction === "incoming" ? "masuk" : "keluar";
  const side = direction === "incoming" ? "Masuk" : "Keluar";
  const upload = isArchive && direction === "outgoing";
  const title = letterId ? `Edit Surat ${side}` : upload ? "Unggah Surat Keluar" : isArchive ? `Catat Surat ${side} Lama` : "Catat Surat Masuk";

  return (
    <div className="p-6 space-y-6">
      <Link href={`/app/${slug}/letters/${folder}${letterId ? `/${letterId}` : ""}`}
        className="flex w-fit items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ChevronLeft className="h-4 w-4" /> Kembali
      </Link>
      <div>
        <h1 className="text-xl font-semibold">{title}</h1>
        {upload && (
          <p className="text-sm text-muted-foreground mt-0.5">
            Surat jadi (PDF atau foto) dari luar aplikasi. Setelah disimpan bisa dikirim ke organisasi lain. Tidak memakai penomoran otomatis.
          </p>
        )}
        {isArchive && !upload && (
          <p className="text-sm text-muted-foreground mt-0.5">
            Data Lama: dokumentasi surat yang sudah ada. Tidak memakai penomoran otomatis dan tetap dihitung sebagai surat {side.toLowerCase()}.
          </p>
        )}
      </div>
      <RecordLetterForm
        slug={slug} direction={direction} isArchive={isArchive} letterId={letterId} initial={initial}
        orgName={(general["site_name"] as string | undefined) ?? ""}
        letterTypes={types.filter((t) => t.active || t.id === initial?.typeId)}
        contacts={contacts}
      />
    </div>
  );
}
