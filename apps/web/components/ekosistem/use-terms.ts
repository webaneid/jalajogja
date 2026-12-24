"use client";

import * as React from "react";
import type { TermOption } from "@/lib/ecosystem-terms.server";

export type { TermOption };

let shared: Promise<TermOption[]> | null = null;

/** Kamus dimuat sekali per halaman, dipakai semua kotak isian. */
export function useTerms(): TermOption[] {
  const [terms, setTerms] = React.useState<TermOption[]>([]);
  React.useEffect(() => {
    shared ??= fetch("/api/ekosistem/terms")
      .then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
      .then((d: { terms: TermOption[] }) => d.terms)
      .catch(() => { shared = null; return []; });
    void shared.then(setTerms);
  }, []);
  return terms;
}
