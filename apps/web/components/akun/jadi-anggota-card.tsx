import { eq } from "drizzle-orm";
import { db, tenants } from "@jalajogja/db";
import { PublicButton } from "@/components/website/public/ui/public-button";

/** Ajakan di dashboard akun publik. */
export async function JadiAnggotaCard({ slug, baseUrl }: { slug: string; baseUrl: string }) {
  const [tenant] = await db.select({ name: tenants.name }).from(tenants).where(eq(tenants.slug, slug)).limit(1);
  return (
    <div className="rounded-xl border border-border bg-primary/5 p-5 space-y-3">
      <p className="text-sm">
        Jika Anda alumni Gontor, Anda dapat mendaftar sebagai anggota <strong>{tenant?.name ?? slug}</strong>.
      </p>
      <PublicButton href={`${baseUrl}/akun/jadi-anggota`} size="sm">Daftar menjadi Anggota</PublicButton>
    </div>
  );
}
