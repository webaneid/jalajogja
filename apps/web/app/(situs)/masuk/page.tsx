import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getCurrentSession } from "@/lib/tenant";
import { AuthCard } from "@/components/situs/card";
import { LoginForm } from "@/components/situs/auth-forms";

export const metadata: Metadata = { title: "Masuk", alternates: { canonical: "/masuk" } };

export default async function LoginPage() {
  if ((await getCurrentSession())?.user) redirect("/mulai");
  return <AuthCard title="Masuk" description="Satu akun untuk semua layanan."><LoginForm /></AuthCard>;
}
