// Kartu "Langkah Pendaftaran" di /akun.
import { OnboardingSteps } from "@/components/akun/onboarding-steps";
import { PublicButton } from "@/components/website/public/ui/public-button";
import type { Onboarding } from "@/lib/onboarding";

export function OnboardingCard({ data, baseUrl }: { data: Onboarding; baseUrl: string }) {
  if (!data.current) return null;
  return (
    <div className="rounded-xl border border-border bg-background p-5 space-y-3">
      <p className="text-sm font-semibold">Langkah Pendaftaran {data.tenantName}</p>
      <OnboardingSteps data={data} />
      <div className="border-t border-border pt-3 space-y-2">
        <p className="text-sm">{data.text}</p>
        <div className="flex flex-wrap gap-2">
          {data.actions.map((a, i) => (
            <PublicButton key={a.href} href={`${baseUrl}${a.href}`} size="sm" variant={i === 0 ? "primary" : "outline-primary"}>
              {a.label}
            </PublicButton>
          ))}
        </div>
      </div>
    </div>
  );
}
