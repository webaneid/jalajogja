import Link from "next/link";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { resolveBaseUrl } from "@/lib/resolve-base-url";
import { programMember } from "@/lib/sinergi-program-member.server";
import { businessesOfMember, getCategories, listListings, listPrograms, memberInquiries } from "@/lib/sinergi-program.server";
import { MemberProgram } from "@/components/program/member-program";
import { InquiryList } from "@/components/program/inquiry-list";

export const dynamic = "force-dynamic";

export default async function ProgramSayaPage({ params }: { params: Promise<{ tenant: string }> }) {
  const { tenant: slug } = await params;
  const baseUrl = await resolveBaseUrl(slug);
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user) redirect(`${baseUrl}/login?redirect=${baseUrl}/akun/sinergi/program`);
  const ctx = await programMember(slug, session.user.id);
  if (!ctx) {
    return <p className="rounded-xl border border-border p-4 text-sm text-muted-foreground">Program hanya untuk anggota aktif.</p>;
  }

  const [programs, businesses, inquiries] = await Promise.all([
    listPrograms(ctx.tenant.id, true), businessesOfMember(ctx.memberId), memberInquiries(ctx.tenant.id, ctx.memberId),
  ]);
  const details = await Promise.all(programs.map(async (p) => ({
    id: p.id, slug: p.slug, title: p.title, excerpt: p.excerpt,
    categories: await getCategories(p.id),
    listings: await listListings(p.id, ctx.memberId),
  })));

  return (
    <div className="space-y-6">
      <div>
        <Link href={`${baseUrl}/akun/sinergi`} className="text-sm text-muted-foreground">← Sinergi</Link>
        <h1 className="mt-1 text-xl font-bold">Program Sinergi</h1>
        <p className="text-sm text-muted-foreground">Ikutkan usaha Anda supaya ditemukan calon pelanggan di halaman program.</p>
      </div>

      {businesses.length === 0 && (
        <p className="rounded-xl border border-border p-4 text-sm">
          Anda belum punya data usaha. <a className="underline" href={`${baseUrl}/akun/usaha`}>Isi data usaha</a> dulu untuk bisa ikut.
        </p>
      )}

      {details.length === 0 && <p className="rounded-xl border border-border p-4 text-sm text-muted-foreground">Belum ada program yang dibuka.</p>}
      {details.map((p) => (
        <MemberProgram key={p.id} slug={slug} baseUrl={baseUrl} program={p} businesses={businesses} />
      ))}

      <section className="space-y-2">
        <h2 className="font-semibold">Kebutuhan masuk untuk Anda</h2>
        <InquiryList inquiries={inquiries} />
      </section>
    </div>
  );
}
