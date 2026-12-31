"use client";

import { ResponsiveTable } from "@/components/ui/responsive-table";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Combobox } from "@/components/ui/combobox";
import { ListingForm, type BusinessOption } from "./listing-form";
import {
  memberBusinessesAction, moderateListingAction, removeListingAsAdminAction, saveListingAsAdminAction, searchMembersAction,
} from "@/app/(dashboard)/app/[tenant]/members/sinergi/program/actions";

type Listing = {
  id: string; categoryId: string; businessId: string; offer: string; status: "pending" | "approved" | "hidden";
  filledBy: "member" | "admin"; category: string; business: string; member: string; numberShown: boolean; clicks: number;
};
type Props = { slug: string; programId: string; categories: { id: string; name: string }[]; listings: Listing[]; editable: boolean };

const STATUS = { pending: "Menunggu", approved: "Tampil", hidden: "Disembunyikan" } as const;

export function AdminListings({ slug, programId, categories, listings, editable }: Props) {
  const router = useRouter();
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<string | null>(null);
  const [removing, setRemoving] = useState<string | null>(null);
  const [pending, start] = useTransition();

  // Pilih anggota dulu, baru usahanya
  const [options, setOptions] = useState<{ value: string; label: string }[]>([]);
  const [memberId, setMemberId] = useState("");
  const [businesses, setBusinesses] = useState<BusinessOption[] | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  const search = (q: string) => {
    clearTimeout(timer.current);
    timer.current = setTimeout(async () => {
      const rows = await searchMembersAction(slug, q);
      setOptions(rows.map((m) => ({ value: m.id, label: m.name })));
    }, 300);
  };
  const pickMember = async (id: string) => {
    setMemberId(id);
    setBusinesses(null);
    if (id) setBusinesses(await memberBusinessesAction(slug, id));
  };
  const closeAdd = () => { setAdding(false); setMemberId(""); setBusinesses(null); };

  const act = (fn: () => Promise<{ ok: boolean; error?: string }>) => start(async () => {
    const res = await fn();
    if (!res.ok) alert(res.error);
    setRemoving(null);
    router.refresh();
  });

  return (
    <div className="space-y-3">
      {editable && (adding ? (
        <div className="space-y-3 rounded-lg border border-border p-3">
          <div className="space-y-1 text-sm">
            <span className="font-medium">Anggota *</span>
            <Combobox options={options} value={memberId} onValueChange={pickMember} onSearchChange={search}
              placeholder="Cari nama anggota" searchPlaceholder="Ketik minimal 2 huruf..." emptyText="Tidak ditemukan." />
          </div>
          {businesses?.length === 0 && (
            <p className="text-sm text-muted-foreground">
              Anggota ini belum punya data usaha. <a className="underline" href={`/app/${slug}/members/${memberId}/edit`}>Isi data usahanya</a>.
            </p>
          )}
          {businesses && businesses.length > 0 ? (
            <ListingForm key={memberId} categories={categories} businesses={businesses} askConsent={false}
              completeHref={`/app/${slug}/members/${memberId}/edit`} submitLabel="Ikutkan" onCancel={closeAdd}
              onSubmit={async (v) => {
                const res = await saveListingAsAdminAction(slug, null, { programId, ...v });
                if (res.ok) { closeAdd(); router.refresh(); }
                return res;
              }} />
          ) : (
            <Button type="button" size="sm" variant="outline" onClick={closeAdd}>Batal</Button>
          )}
        </div>
      ) : (
        <Button type="button" size="sm" onClick={() => setAdding(true)}>Isikan keikutsertaan anggota</Button>
      ))}

      <ResponsiveTable
        rows={listings} rowKey={(l) => l.id} empty="Belum ada peserta."
        replace={(l) => editing === l.id ? (
          <div className="space-y-2">
            <p className="text-sm font-medium">{l.business} <span className="font-normal text-muted-foreground">· {l.member}</span></p>
            <ListingForm categories={categories} businesses={[{ id: l.businessId, name: l.business, missing: [] }]} lockBusiness
              initial={{ businessId: l.businessId, categoryId: l.categoryId, offer: l.offer, consent: false }}
              askConsent={false} submitLabel="Simpan" onCancel={() => setEditing(null)}
              onSubmit={async (v) => {
                const res = await saveListingAsAdminAction(slug, l.id, { programId, ...v });
                if (res.ok) { setEditing(null); router.refresh(); }
                return res;
              }} />
          </div>
        ) : null}
        columns={[
          { key: "business", header: "Usaha", card: "title", className: "min-w-44", cell: (l) => <><span className="font-medium">{l.business}</span><span className="block text-xs font-normal text-muted-foreground">{l.member}</span></> },
          { key: "category", header: "Kategori", cell: (l) => <Badge variant="outline">{l.category}</Badge> },
          { key: "offer", header: "Tawaran", className: "min-w-56", cell: (l) => l.offer },
          { key: "whatsapp", header: "WhatsApp", cell: (l) => (
            <span className="text-xs text-muted-foreground">Klik: {l.clicks} · {l.numberShown ? "tombol aktif" : "tanpa tombol (belum disetujui pemilik)"}{l.filledBy === "admin" ? " · diisikan pengurus" : ""}</span>
          ) },
          { key: "status", header: "Status", cell: (l) => <Badge variant={l.status === "approved" ? "default" : "secondary"}>{STATUS[l.status]}</Badge> },
          ...(editable ? [{ key: "actions", header: "", card: "actions" as const, cell: (l: Listing) => (
            <div className="flex flex-wrap items-center justify-end gap-3 text-xs">
              {l.status !== "approved" && <button type="button" disabled={pending} className="font-semibold underline" onClick={() => act(() => moderateListingAction(slug, l.id, "approved"))}>Setujui</button>}
              {l.status !== "hidden" && <button type="button" disabled={pending} className="underline" onClick={() => act(() => moderateListingAction(slug, l.id, "hidden"))}>Sembunyikan</button>}
              <button type="button" className="underline" onClick={() => setEditing(l.id)}>Ubah</button>
              {removing === l.id ? (
                <>
                  <span>Keluarkan dari program?</span>
                  <button type="button" disabled={pending} className="font-semibold text-destructive underline" onClick={() => act(() => removeListingAsAdminAction(slug, l.id))}>Ya</button>
                  <button type="button" className="underline" onClick={() => setRemoving(null)}>Batal</button>
                </>
              ) : (
                <button type="button" className="text-destructive underline" onClick={() => setRemoving(l.id)}>Keluarkan</button>
              )}
            </div>
          ) }] : []),
        ]}
      />
    </div>
  );
}
