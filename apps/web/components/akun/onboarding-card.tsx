// Kartu "pendaftaran belum selesai" di /akun.
import { CircleAlert } from "lucide-react";
import { PublicButton } from "@/components/website/public/ui/public-button";
import { OnboardingProgress, onboardingHeading } from "@/components/akun/onboarding-progress";
import type { Onboarding } from "@/lib/onboarding";

export function OnboardingCard({ data, baseUrl }: { data: Onboarding; baseUrl: string }) {
  if (!data.current) return null;
  // Sudah menjawab "Tidak mau gabung": satu baris tenang, tetap ada jalan kalau berubah pikiran
  if (data.declined) return (
    <div className="rounded-xl border border-border bg-background p-4 flex flex-wrap items-center justify-between gap-2">
      <p className="text-sm text-muted-foreground">Anda memilih tidak bergabung dengan {data.tenantName}.</p>
      <PublicButton href={`${baseUrl}/gabung`} size="sm" variant="ghost">Saya mau gabung</PublicButton>
    </div>
  );
  return (
    <div className="rounded-xl border-2 border-primary bg-background p-5 space-y-3 shadow-sm">
      <p className="flex items-start gap-2 text-base font-bold">
        <CircleAlert className="mt-0.5 h-5 w-5 shrink-0 text-primary" /> {onboardingHeading(data)}
      </p>
      <OnboardingProgress data={data} baseUrl={baseUrl} />
    </div>
  );
}
