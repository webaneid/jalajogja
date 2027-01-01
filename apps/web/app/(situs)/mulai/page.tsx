import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentSession } from "@/lib/tenant";
import { listUserContexts } from "@/lib/user-contexts.server";
import { getPlatformIdentity } from "@/lib/platform-account.server";
import { SignOutButton } from "@/components/situs/sign-out-button";
import { VerifyEmail } from "@/components/situs/verify-email";
import { getApplicant, listMyApplications } from "@/lib/tenant-application.server";
import { STATUS_LABELS, STATUS_STYLE, TYPE_LABELS } from "@/lib/tenant-application";

export const metadata: Metadata = { title: "Akun saya", robots: "noindex,nofollow" };

export default async function StartPage() {
  const session = await getCurrentSession();
  if (!session?.user) redirect("/masuk");
  const [contexts, brand, applicant, applications] = await Promise.all([
    listUserContexts(), getPlatformIdentity(), getApplicant(session.user.id), listMyApplications(session.user.id),
  ]);
  const open = applications.find((a) => ["menunggu", "perbaikan", "diproses"].includes(a.status));

  return (
    <div className="mx-auto w-full max-w-2xl space-y-6 px-4 py-12">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Halo, {session.user.name}</h1>
          <p className="text-sm text-muted-foreground">{session.user.email}</p>
        </div>
        <SignOutButton />
      </div>

      {contexts.length > 0 && (
        <section className="space-y-3 rounded-xl border border-border p-5">
          <h2 className="font-semibold">Organisasi Anda</h2>
          {contexts.map((c) => (
            <div key={c.href} className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-sm">{c.name}{c.kind === "produsen" ? " (produsen)" : ""}</span>
              <Link href={c.href} className="btn btn-primary btn-sm">Buka dashboard</Link>
            </div>
          ))}
        </section>
      )}

      {applications.length > 0 && (
        <section className="space-y-3 rounded-xl border border-border p-5">
          <h2 className="font-semibold">Pengajuan Anda</h2>
          {applications.map((a) => (
            <div key={a.id} className="space-y-1 border-b border-border pb-3 last:border-0 last:pb-0">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-sm font-medium">{a.name} <span className="font-normal text-muted-foreground">({TYPE_LABELS[a.type]})</span></span>
                <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${STATUS_STYLE[a.status]}`}>{STATUS_LABELS[a.status]}</span>
              </div>
              {a.reviewNote && <p className="text-sm text-muted-foreground">Catatan: {a.reviewNote}</p>}
              {a.status === "perbaikan" && <Link href="/mulai/pengajuan" className="btn btn-primary btn-sm">Perbaiki</Link>}
            </div>
          ))}
        </section>
      )}

      {!open && (
        <section className="space-y-3 rounded-xl border border-border p-5">
          <h2 className="font-semibold">Daftarkan organisasi</h2>
          {!applicant.verified ? (
            <>
              <p className="text-sm text-muted-foreground">Verifikasi email Anda lebih dulu.</p>
              <VerifyEmail />
            </>
          ) : applicant.conflict || !applicant.hasIdentity ? (
            <p className="text-sm text-muted-foreground">
              Data akun Anda perlu diperiksa pengelola sebelum bisa mengajukan
              {brand.email && <>: <a href={`mailto:${brand.email}`} className="underline">{brand.email}</a></>}.
            </p>
          ) : (
            <>
              <p className="text-sm text-muted-foreground">PC IKPM, forum, atau marhalah. Diperiksa pengelola sebelum aktif.</p>
              <Link href="/mulai/pengajuan" className="btn btn-primary btn-sm">Isi formulir</Link>
            </>
          )}
        </section>
      )}
    </div>
  );
}
