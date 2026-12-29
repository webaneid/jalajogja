import "server-only";

// Pintu penyelarasan periode (ADR-0015): sekali per permintaan, dan tidak pernah menggagalkan halaman.
import { cache } from "react";
import { syncTerms } from "@/lib/officer-term.server";

export const ensureTerms = cache(async (slug: string) => {
  try { await syncTerms(slug); }
  catch (e) { console.error("[ensureTerms]", e instanceof Error ? e.message : "unknown"); }
});
