import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentSession } from "@/lib/tenant";
import { listUserContexts } from "@/lib/user-contexts.server";
import { getPlatformIdentity } from "@/lib/platform-account.server";
import { SignOutButton } from "@/components/situs/sign-out-button";

export const metadata: Metadata = { title: "Akun saya", robots: "noindex,nofollow" };

export default async function StartPage() {
  const session = await getCurrentSession();
  if (!session?.user) redirect("/masuk");
  const [contexts, brand] = await Promise.all([listUserContexts(), getPlatformIdentity()]);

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

      <section className="space-y-2 rounded-xl border border-border p-5">
        <h2 className="font-semibold">Daftarkan organisasi</h2>
        <p className="text-sm text-muted-foreground">
          Formulir pengajuan organisasi segera dibuka.
          {brand.email && <> Untuk sementara, hubungi <a href={`mailto:${brand.email}`} className="underline">{brand.email}</a>.</>}
        </p>
      </section>
    </div>
  );
}
