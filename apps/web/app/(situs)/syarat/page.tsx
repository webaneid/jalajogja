import type { Metadata } from "next";
import { LegalPage } from "@/components/situs/legal-page";
import { TERMS } from "@/lib/legal";

export const metadata: Metadata = { title: "Syarat Layanan", alternates: { canonical: "/syarat" } };

export default function TermsPage() {
  return <LegalPage title="Syarat Layanan" sections={TERMS} />;
}
