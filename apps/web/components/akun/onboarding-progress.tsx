// Isi popup pengarah dan kartu /akun: sejauh mana pendaftaran, dan apa yang harus diisi sekarang.
import { PublicButton } from "@/components/website/public/ui/public-button";
import type { Onboarding } from "@/lib/onboarding";

export function onboardingHeading(d: Onboarding): string {
  const step = d.steps.find((s) => s.key === d.current);
  if (d.member || !d.actions.length || step?.optional) return d.title;   // sudah anggota, menunggu, atau hanya disarankan
  return d.applicant ? "Pendaftaran Anda belum selesai" : `Anda belum menjadi anggota ${d.tenantName}`;
}

export function OnboardingProgress({ data, baseUrl }: { data: Onboarding; baseUrl: string }) {
  const index = data.steps.findIndex((s) => s.key === data.current);
  if (index < 0) return null;
  const next    = data.steps.slice(index + 1).filter((s) => !s.done).map((s) => s.label);
  const choose  = data.actions.length > 1;
  return (
    <div className="space-y-3">
      {!data.member && <div className="space-y-1.5">
        <p className="text-xs font-semibold text-muted-foreground">Langkah {index + 1} dari {data.steps.length}: {data.steps[index]!.label}</p>
        <div className="flex gap-1" aria-hidden>
          {data.steps.map((s, i) => (
            <span key={s.key} className={`h-2 flex-1 rounded-full ${s.done ? "bg-primary" : i === index ? "bg-primary/40" : "bg-muted"}`} />
          ))}
        </div>
      </div>}
      <p className="text-sm">{data.text}</p>
      {data.actions.length > 0 && (
        <div className="flex min-w-0 flex-col gap-2">
          {choose && <p className="text-sm font-semibold">Pilih salah satu untuk diisi:</p>}
          {data.actions.map((a) => (
            <PublicButton key={a.href} href={`${baseUrl}${a.href}`} size="md" variant={choose ? "outline-primary" : "primary"}
              className="btn-full whitespace-normal! text-center">
              {a.label}
            </PublicButton>
          ))}
        </div>
      )}
      {next.length > 0 && <p className="text-xs text-muted-foreground">Sesudah ini: {next.join(" · ")}</p>}
    </div>
  );
}
