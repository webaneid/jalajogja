// Tanda tangan notulen lewat tautan: wajib masuk, hanya orang yang ditunjuk yang bisa melihat isi.
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { auth } from "@/lib/auth";
import { isActiveTenant } from "@/lib/tenant-active";
import { signContext, signedQr, signerUserId } from "@/lib/minutes-sign.server";
import { minutesPageSettings, notulenBodyHtml, signedFonts } from "@/lib/minutes-print.server";
import { minutesBodyCss, minutesDoc } from "@/lib/minutes-doc";
import { documentBodyCss } from "@/lib/document-style";
import { SignLoginForm } from "../../sign/[token]/sign-login-form";
import { SignMinutesButton } from "./sign-button";

export const metadata = { robots: { index: false, follow: false } };

const Card = ({ title, children }: { title: string; children: React.ReactNode }) => (
  <div className="mx-auto w-full max-w-md px-4 py-12">
    <div className="space-y-4 rounded-xl border border-border bg-background p-6">
      <p className="font-semibold">{title}</p>
      {children}
    </div>
  </div>
);

export default async function SignMinutesPage({ params }: { params: Promise<{ tenant: string; token: string }> }) {
  const { tenant: slug, token } = await params;
  if (!(await isActiveTenant(slug))) notFound();
  const ctx = await signContext(slug, token);
  if (!ctx) {
    return <Card title="Tautan Tidak Berlaku"><p className="text-sm text-muted-foreground">Minta notulis mengirim tautan baru.</p></Card>;
  }
  const { sig, row } = ctx;
  const session = await auth.api.getSession({ headers: await headers() });
  // Sebelum masuk tidak ada isi rapat yang ditampilkan
  if (!session?.user?.id) {
    return (
      <Card title="Masuk untuk menandatangani notulen">
        <SignLoginForm slug={slug} redirectTo={`/${slug}/ttd-notulen/${token}`} />
      </Card>
    );
  }
  if ((await signerUserId(slug, row, sig.role)) !== session.user.id) {
    return <Card title="Akses Ditolak"><p className="text-sm text-muted-foreground">Tautan ini untuk orang lain.</p></Card>;
  }

  const s = await minutesPageSettings(slug, "");
  const fonts = signedFonts(row.docFonts, await signedQr(slug, row.id)) ?? s.fonts;
  const role = sig.role === "leader" ? "Pimpinan Rapat" : "Notulis";
  return (
    <div className="mx-auto w-full max-w-3xl space-y-4 px-4 py-8">
      <p className="text-sm text-muted-foreground">Anda menandatangani sebagai <strong>{role}</strong>. Baca dulu isinya.</p>
      <div className="overflow-x-auto rounded-xl border border-border bg-white p-4 text-black">
        <style>{documentBodyCss(".body-notulen", fonts) + minutesBodyCss(".body-notulen", s.color)}</style>
        <div className="body-notulen" dangerouslySetInnerHTML={{ __html: notulenBodyHtml(minutesDoc(row, s.org.name)) }} />
      </div>
      {sig.signedAt
        ? <p className="rounded-lg border border-border p-4 text-sm font-medium text-green-700">Sudah ditandatangani. Terima kasih.</p>
        : <SignMinutesButton slug={slug} token={token} version={row.updatedAt.toISOString()} />}
    </div>
  );
}
