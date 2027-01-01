// Tipe bersama server ↔ client untuk panduan pendaftaran. Client-safe.
export type OnboardingStepKey = "account" | "data" | "directory" | "join" | "approval";
export type OnboardingStep = { key: OnboardingStepKey; label: string; done: boolean; optional?: boolean };
export type OnboardingAction = { label: string; href: string };  // href relatif terhadap baseUrl tenant
export type Onboarding = {
  tenantName: string;
  mandatory:  boolean;
  applicant:  boolean;                   // false = forum: belum mendaftar, hanya mampir
  canDecline: boolean;                   // forum: boleh menjawab "Tidak mau gabung"
  declined:   boolean;                   // sudah menjawab itu: tanpa popup
  member:     boolean;                   // forum: sudah anggota aktif, tinggal melengkapi data
  steps:      OnboardingStep[];
  current:    OnboardingStepKey | null;  // null = semua selesai
  title:      string;
  text:       string;
  actions:    OnboardingAction[];        // kosong = sedang menunggu pihak lain
};

/** Dipicu form setelah simpan, supaya panduan mengecek ulang langkah. */
export const ONBOARDING_REFRESH_EVENT = "onboarding:refresh";
