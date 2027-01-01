"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { markNoticesReadAction } from "@/app/(dashboard)/app/[tenant]/notifikasi/actions";

/** Membuka halaman Notifikasi = sudah dibaca; angka di lonceng diperbarui. */
export function MarkRead({ slug }: { slug: string }) {
  const router = useRouter();
  React.useEffect(() => {
    markNoticesReadAction(slug).then((n) => { if (n) router.refresh(); });
  }, [slug, router]);
  return null;
}
