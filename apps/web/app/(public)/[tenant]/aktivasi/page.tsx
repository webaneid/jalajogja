import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { isActiveTenant } from "@/lib/tenant-active";
import { ActivationForm } from "./activation-form";

export const metadata: Metadata = { title: "Aktivasi Akun", robots: "noindex, nofollow" };

export default async function AktivasiPage({
  params,
  searchParams,
}: {
  params: Promise<{ tenant: string }>;
  searchParams: Promise<{ k?: string }>;
}) {
  const { tenant: slug } = await params;
  if (!(await isActiveTenant(slug))) notFound();
  const { k = "" } = await searchParams;
  return <ActivationForm slug={slug} linkId={k} />;
}
