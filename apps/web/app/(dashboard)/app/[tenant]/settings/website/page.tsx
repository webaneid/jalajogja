import { redirect } from "next/navigation";

// Pindah ke modul Website; alamat lama tetap jalan
export default async function MovedWebsiteSettings({ params, searchParams }: {
  params: Promise<{ tenant: string }>;
  searchParams: Promise<Record<string, string>>;
}) {
  const query = new URLSearchParams(await searchParams).toString();
  redirect(`/app/${(await params).tenant}/website/pengaturan${query ? `?${query}` : ""}`);
}
