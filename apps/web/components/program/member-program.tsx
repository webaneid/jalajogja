"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Badge } from "@/components/ui/badge";
import { ListingForm, type BusinessOption } from "./listing-form";
import { removeMyListingAction, saveMyListingAction } from "@/app/(public)/[tenant]/akun/sinergi/program/actions";

type Listing = {
  id: string; categoryId: string; businessId: string; offer: string; status: "pending" | "approved" | "hidden";
  category: string; business: string; consent: boolean; numberShown: boolean; clicks: number;
};
type Program = {
  id: string; slug: string; title: string; excerpt: string | null;
  categories: { id: string; name: string }[]; listings: Listing[];
};

const STATUS = { pending: "Menunggu persetujuan pengurus", approved: "Tampil", hidden: "Disembunyikan pengurus" } as const;

export function MemberProgram({ slug, baseUrl, program, businesses }: {
  slug: string; baseUrl: string; program: Program; businesses: BusinessOption[];
}) {
  const router = useRouter();
  const [open, setOpen] = useState<"new" | string | null>(null);
  const [removing, setRemoving] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const completeHref = `${baseUrl}/akun/usaha`;

  return (
    <section className="space-y-3 rounded-xl border border-border p-4">
      <div>
        <h2 className="font-semibold">{program.title}</h2>
        {program.excerpt && <p className="text-sm text-muted-foreground">{program.excerpt}</p>}
        <a href={`${baseUrl}/${program.slug}`} className="text-xs underline">Lihat halaman program</a>
      </div>

      {program.listings.map((l) => (
        <div key={l.id} className="space-y-2 rounded-lg bg-muted/40 p-3 text-sm">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-medium">{l.business}</span>
            <Badge variant="outline">{l.category}</Badge>
            <Badge variant={l.status === "approved" ? "default" : "secondary"}>{STATUS[l.status]}</Badge>
          </div>
          <p>{l.offer}</p>
          <p className="text-xs text-muted-foreground">
            Klik WhatsApp: {l.clicks} · {l.numberShown ? "Nomor bisa dihubungi pengunjung" : "Tombol WhatsApp belum aktif — tekan Ubah lalu centang persetujuan"}
          </p>
          {open === l.id ? (
            <ListingForm categories={program.categories} businesses={[{ id: l.businessId, name: l.business, missing: [] }]} lockBusiness
              initial={{ businessId: l.businessId, categoryId: l.categoryId, offer: l.offer, consent: l.consent }}
              askConsent submitLabel="Simpan" onCancel={() => setOpen(null)}
              onSubmit={async (v) => {
                const res = await saveMyListingAction(slug, l.id, { programId: program.id, ...v });
                if (res.ok) { setOpen(null); router.refresh(); }
                return res;
              }} />
          ) : (
            <div className="flex flex-wrap items-center gap-3 text-xs">
              <button type="button" className="underline" onClick={() => setOpen(l.id)}>Ubah</button>
              {removing === l.id ? (
                <>
                  <span>Berhenti dari program ini?</span>
                  <button type="button" disabled={pending} className="font-semibold text-destructive underline"
                    onClick={() => start(async () => {
                      const res = await removeMyListingAction(slug, l.id);
                      if (!res.ok) alert(res.error);
                      setRemoving(null);
                      router.refresh();
                    })}>Ya, berhenti</button>
                  <button type="button" className="underline" onClick={() => setRemoving(null)}>Batal</button>
                </>
              ) : (
                <button type="button" className="text-destructive underline" onClick={() => setRemoving(l.id)}>Berhenti ikut</button>
              )}
            </div>
          )}
        </div>
      ))}

      {/* Sudah ikut (termasuk diisikan pengurus): cukup Ubah / Berhenti ikut */}
      {program.listings.length === 0 && businesses.length > 0 && (open === "new" ? (
        <ListingForm categories={program.categories} businesses={businesses} askConsent completeHref={completeHref}
          submitLabel="Kirim" onCancel={() => setOpen(null)}
          onSubmit={async (v) => {
            const res = await saveMyListingAction(slug, null, { programId: program.id, ...v });
            if (res.ok) { setOpen(null); router.refresh(); }
            return res;
          }} />
      ) : (
        <button type="button" className="btn btn-primary btn-sm" onClick={() => setOpen("new")}>Ikut program ini</button>
      ))}
    </section>
  );
}
