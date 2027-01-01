// Kartu "pendaftaran belum selesai" di /akun.
import { CircleAlert } from "lucide-react";
import { OnboardingProgress, onboardingHeading } from "@/components/akun/onboarding-progress";
import type { Onboarding } from "@/lib/onboarding";

export function OnboardingCard({ data, baseUrl }: { data: Onboarding; baseUrl: string }) {
  if (!data.current) return null;
  return (
    <div className="rounded-xl border-2 border-primary bg-background p-5 space-y-3 shadow-sm">
      <p className="flex items-start gap-2 text-base font-bold">
        <CircleAlert className="mt-0.5 h-5 w-5 shrink-0 text-primary" /> {onboardingHeading(data)}
      </p>
      <OnboardingProgress data={data} baseUrl={baseUrl} />
    </div>
  );
}
