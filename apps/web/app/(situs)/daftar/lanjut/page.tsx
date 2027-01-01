import type { Metadata } from "next";
import Link from "next/link";
import { checkSignup, emailFromSignupToken } from "@/lib/platform-account.server";
import { AuthCard } from "@/components/situs/card";
import { CompleteForm } from "@/components/situs/complete-form";

export const metadata: Metadata = { title: "Lengkapi pendaftaran", robots: "noindex,nofollow", referrer: "no-referrer" };

export default async function CompleteSignupPage({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const { token = "" } = await searchParams;
  const email = await emailFromSignupToken(token);
  const check = email ? await checkSignup({ email, name: "" }) : null;

  return (
    <AuthCard title="Lengkapi pendaftaran">
      {check?.status === "new" ? (
        <CompleteForm proof={{ token }} check={check} />
      ) : (
        <div className="space-y-4 text-center text-sm">
          <p>
            {check?.status === "member_protected"
              ? "Data anggota ini milik pengurus. Minta kode aktivasi ke pengurus organisasi Anda."
              : check ? "Email ini sudah punya akun." : "Tautan sudah tidak berlaku atau salah."}
          </p>
          <Link href={check ? "/masuk" : "/daftar"} className="btn btn-primary btn-md">{check ? "Masuk" : "Daftar ulang"}</Link>
        </div>
      )}
    </AuthCard>
  );
}
