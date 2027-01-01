import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { getCurrentSession } from "@/lib/tenant";
import { availableCabang, getApplicant, listMyApplications } from "@/lib/tenant-application.server";
import { ApplicationForm } from "@/components/situs/application-form";

export const metadata: Metadata = { title: "Daftarkan organisasi", robots: "noindex,nofollow" };

export default async function ApplicationPage() {
  const session = await getCurrentSession();
  if (!session?.user) redirect("/masuk");
  const [applicant, mine, cabang] = await Promise.all([
    getApplicant(session.user.id), listMyApplications(session.user.id), availableCabang(),
  ]);
  const open = mine.find((a) => ["menunggu", "perbaikan", "diproses"].includes(a.status));
  if (!applicant.verified || !applicant.hasIdentity || applicant.conflict || (open && open.status !== "perbaikan")) redirect("/mulai");

  return (
    <div className="mx-auto w-full max-w-2xl space-y-6 px-4 py-12">
      <div>
        <Link href="/mulai" className="text-sm underline">Kembali</Link>
        <h1 className="mt-2 text-2xl font-bold">{open ? "Perbaiki pengajuan" : "Daftarkan organisasi"}</h1>
        <p className="text-sm text-muted-foreground">Anda akan menjadi owner bila disetujui.</p>
      </div>
      {open?.reviewNote && (
        <p className="rounded-lg border border-orange-200 bg-orange-50 px-4 py-3 text-sm text-orange-800">
          <strong>Catatan pengelola:</strong> {open.reviewNote}
        </p>
      )}
      <ApplicationForm cabang={cabang} host={(await headers()).get("host") ?? "jalakarta.com"} defaults={{
        type: open?.type ?? "", name: open?.name ?? "", slug: open?.slug ?? "", refCabangId: open?.refCabangId ?? "",
        marhalahYear: open?.marhalahYear ? String(open.marhalahYear) : "", marhalahPeriod: open?.marhalahPeriod ?? "",
        position: open?.position ?? "", stambuk: open?.stambuk ?? applicant.stambuk, domain: open?.domain ?? "",
        note: open?.note ?? "", fileName: open?.fileName ?? "",
      }} />
    </div>
  );
}
