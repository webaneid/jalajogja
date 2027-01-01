import type { Metadata } from "next";
import { LegalPage } from "@/components/situs/legal-page";
import { PRIVACY } from "@/lib/legal";

export const metadata: Metadata = { title: "Kebijakan Privasi", alternates: { canonical: "/privasi" } };

export default function PrivacyPage() {
  return <LegalPage title="Kebijakan Privasi" sections={PRIVACY} />;
}
