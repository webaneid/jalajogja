// Tanda tangan Laporan Tahunan lewat tautan: wajib masuk, hanya orang yang ditunjuk yang bisa membaca.
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { auth } from "@/lib/auth";
import { isActiveTenant } from "@/lib/tenant-active";
import { isSigner, refreshDraft, signContext } from "@/lib/report-sign.server";
import { SignLoginForm } from "../../sign/[token]/sign-login-form";
import { SignPanel } from "./sign-panel";

export const metadata = { robots: { index: false, follow: false } };

const Card = ({ title, children }: { title: string; children: React.ReactNode }) => (
  <div className="mx-auto w-full max-w-md px-4 py-12">
    <div className="space-y-4 rounded-xl border border-border bg-background p-6">
      <p className="font-semibold">{title}</p>
      {children}
    </div>
  </div>
);

export default async function SignReportPage({ params }: { params: Promise<{ tenant: string; token: string }> }) {
  const { tenant: slug, token } = await params;
  if (!(await isActiveTenant(slug))) notFound();
  const ctx = await signContext(slug, token);
  if (!ctx) {
    return <Card title="Tautan Tidak Berlaku"><p className="text-sm text-muted-foreground">Minta pengurus mengirim tautan baru.</p></Card>;
  }
  const { sig, year } = ctx;
  let { final } = ctx;
  const session = await auth.api.getSession({ headers: await headers() });
  // Sebelum masuk tidak ada isi laporan yang ditampilkan
  if (!session?.user?.id) {
    return (
      <Card title="Masuk untuk menandatangani laporan">
        <SignLoginForm slug={slug} redirectTo={`/${slug}/ttd-laporan/${token}`} />
      </Card>
    );
  }
  if (!(await isSigner(sig.memberId, session.user.id))) {
    return <Card title="Akses Ditolak"><p className="text-sm text-muted-foreground">Tautan ini untuk orang lain.</p></Card>;
  }

  // Laporan masih bisa diubah sampai ditandatangani: tampilkan versi terbaru
  if (await refreshDraft(slug, sig.reportId)) final = (await signContext(slug, token))?.final ?? final;

  return (
    <div className="mx-auto w-full max-w-2xl space-y-4 px-4 py-8">
      <div>
        <p className="text-lg font-semibold">Laporan Tahunan {year}</p>
        <p className="text-sm text-muted-foreground">Anda menandatangani sebagai <strong>{sig.position}</strong> atas nama {sig.name}.</p>
      </div>
      <a href={`/api/reports/${sig.reportId}/pdf?slug=${slug}&token=${token}`} target="_blank" rel="noreferrer"
        className="btn btn-outline-primary btn-md btn-full">Baca Laporan (PDF)</a>
      {sig.signedAt
        ? <p className="rounded-lg border border-border p-4 text-sm font-medium text-green-700">Sudah ditandatangani. Terima kasih.</p>
        : <SignPanel slug={slug} token={token} version={final.finalizedAt.toISOString()} />}
    </div>
  );
}
