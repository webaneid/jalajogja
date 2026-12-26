// Daftar langkah — dipakai kartu /akun dan popup.
import { CheckCircle2, Circle, CircleDot } from "lucide-react";
import type { Onboarding } from "@/lib/onboarding";

export function OnboardingSteps({ data }: { data: Onboarding }) {
  return (
    <ol className="space-y-1.5">
      {data.steps.map((s) => {
        const current = s.key === data.current;
        const Icon = s.done ? CheckCircle2 : current ? CircleDot : Circle;
        return (
          <li key={s.key} className={`flex items-start gap-2 text-sm ${current ? "font-semibold" : s.done ? "" : "text-muted-foreground"}`}>
            <Icon className={`mt-0.5 h-4 w-4 shrink-0 ${s.done || current ? "text-primary" : ""}`} />
            <span>
              {s.label}
              {s.optional && !s.done && <span className="font-normal text-muted-foreground"> (disarankan)</span>}
            </span>
          </li>
        );
      })}
    </ol>
  );
}
