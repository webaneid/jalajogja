"use client";

// Popup pengarah langkah pendaftaran di front-end publik. docs/rencana-panduan-pendaftaran.md
import * as React from "react";
import { usePathname, useRouter } from "next/navigation";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { OnboardingProgress, onboardingHeading } from "@/components/akun/onboarding-progress";
import { signOut } from "@/lib/auth-client";
import { ONBOARDING_REFRESH_EVENT, type Onboarding } from "@/lib/onboarding";

// Jangan menyela masuk/daftar, pembayaran, dan verifikasi
const QUIET = ["/login", "/register", "/forgot-password", "/reset-password", "/checkout", "/cart", "/keranjang",
  "/invoice", "/akun/transaksi", "/akun/jadi-anggota", "/sign", "/verify", "/verifikasi", "/invite", "/aktivasi"];

// Halaman isian data: popup tidak boleh menutupi form, termasuk saat orang mengoreksi data lama
const DATA_PAGES = ["/akun/lengkapi", "/akun/data", "/akun/usaha", "/akun/pesantren", "/akun/profesional"];

const under = (path: string, prefix: string) => path === prefix || path.startsWith(`${prefix}/`);

export function OnboardingGuide({ slug, baseUrl }: { slug: string; baseUrl: string }) {
  const pathname = usePathname();
  const router   = useRouter();
  const path = under(pathname, `/${slug}`) ? pathname.slice(slug.length + 1) || "/" : pathname;

  const [data, setData] = React.useState<Onboarding | null>(null);
  const [skipped, setSkipped] = React.useState<string | null>(null);
  // true setelah form menyimpan: popup langkah berikutnya boleh tampil di halaman form itu
  const [advanced, setAdvanced] = React.useState(false);
  const lastStep = React.useRef<string | null>(null);

  const load = React.useCallback(async (afterSave: boolean) => {
    const res = await fetch(`/api/akun/onboarding?slug=${encodeURIComponent(slug)}`, { cache: "no-store" }).catch(() => null);
    if (!res?.ok) return;
    const next = (await res.json() as { data: Onboarding | null }).data;
    const step = next?.current ?? null;
    if (afterSave && step !== lastStep.current) setAdvanced(true);
    lastStep.current = step;
    setData(next);
  }, [slug]);

  React.useEffect(() => { setAdvanced(false); void load(false); }, [load, pathname]);
  React.useEffect(() => {
    const onSaved = () => void load(true);
    window.addEventListener(ONBOARDING_REFRESH_EVENT, onSaved);
    return () => window.removeEventListener(ONBOARDING_REFRESH_EVENT, onSaved);
  }, [load]);

  const key = data?.current ? `onboarding:${slug}:${data.current}` : null;
  React.useEffect(() => {
    if (key && sessionStorage.getItem(key)) setSkipped(key);
  }, [key]);

  if (!data?.current || data.declined || !key) return null;
  // Menunggu pihak lain: cukup kartu di /akun, tidak perlu popup
  if (!data.actions.length) return null;
  if (QUIET.some((p) => under(path, p))) return null;
  // Sedang mengisi data atau di halaman langkahnya sendiri → biarkan
  if (!advanced && (DATA_PAGES.some((p) => under(path, p)) || data.actions.some((a) => under(path, a.href)))) return null;
  if (!data.mandatory && skipped === key) return null;

  const skip = () => {
    if (data.mandatory) return;
    sessionStorage.setItem(key, "1");
    setSkipped(key);
  };

  const decline = async () => {
    const res = await fetch("/api/akun/onboarding", {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ slug }),
    }).catch(() => null);
    if (!res?.ok) return;
    await load(false);
    router.refresh();   // kartu di /akun dirender server
  };

  return (
    <Dialog open onOpenChange={(o) => { if (!o) skip(); }}>
      <DialogContent className="public-layout max-h-[90vh] overflow-y-auto sm:max-w-md" showCloseButton={!data.mandatory}>
        <DialogTitle>{onboardingHeading(data)}</DialogTitle>
        <DialogDescription className="sr-only">{data.title}</DialogDescription>
        <OnboardingProgress data={data} baseUrl={baseUrl} />
        <div className="flex min-w-0 flex-col gap-2">
          {data.canDecline && (
            <button type="button" className="btn btn-outline-dark btn-sm" onClick={() => void decline()}>Tidak mau gabung</button>
          )}
          {data.mandatory ? (
            <button type="button" className="btn btn-ghost btn-sm"
              onClick={() => void signOut({ fetchOptions: { onSuccess: () => { window.location.href = baseUrl || "/"; } } })}>
              Keluar dari akun
            </button>
          ) : (
            <button type="button" className="btn btn-ghost btn-sm" onClick={skip}>Nanti saja</button>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
