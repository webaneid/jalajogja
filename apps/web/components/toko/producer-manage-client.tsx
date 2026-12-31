"use client";
// Daftar + tambah/ubah produsen (ADMIN-ONLY). Doc: docs/arsitektur-produsen.md.
import { Can } from "@/components/dashboard/permission-context";
import { useState, useTransition, useRef } from "react";
import { useRouter } from "next/navigation";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Combobox, type ComboboxOption } from "@/components/ui/combobox";
import { PhoneInput } from "@/components/ui/phone-input";
import { WilayahSelect, type WilayahValue } from "@/components/ui/wilayah-select";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import type { ProducerSourceKind } from "@/lib/producer-resolve";
import { ProductLimitForm } from "@/components/toko/product-limit-form";
import { SharePercentForm } from "@/components/toko/share-percent-form";
import { CourierForm } from "@/components/producer/courier-form";
import { ProducerName, ProducerContact, ProducerAddressText } from "@/components/toko/producer-card";
import { ResponsiveTable } from "@/components/ui/responsive-table";
import type { ProducerView } from "@/lib/producer.server";
import {
  createMemberProducerAction, createCustomProducerAction, updateProducerAction,
  toggleProducerActiveAction, deleteProducerAction, grantProducerLoginAction, revokeProducerLoginAction, setProducerCouriersAction, setProducerProductLimitAction, setProducerSharePercentAction, type CustomProducerInput,
} from "@/app/(dashboard)/app/[tenant]/toko/produsen/actions";
import { CanSave } from "@/components/dashboard/permission-context";

export type ProducerItem = {
  view: ProducerView;
  productCount: number;
  // Akses Portal Produsen (hanya produsen anggota; custom = null). Doc: docs/arsitektur-portal-produsen.md
  portal: { granted: boolean; ownerHasAccount: boolean } | null;
  /** Kurir pilihan produsen (§ 25); null = ikut pengaturan admin */
  couriers: string[] | null;
  /** Hasil pengajuan produsen: batas produk (null = tanpa batas), bagi hasil disepakati (%), brand */
  terms: { productLimit: number | null; sharePercent: string | null; brand: string | null };
  /** Riwayat perubahan persentase bagi hasil (terbaru dulu, maks. 5) */
  shareHistory: { oldPercent: string | null; newPercent: string; at: string; by: string | null }[];
  edit: { name: string; whatsapp: string; addressDetail: string; provinceId?: number; regencyId?: number; districtId?: number; villageId?: number; postalCode: string; notes: string };
};

const SOURCE_OPTIONS: ComboboxOption[] = [
  { value: "usaha", label: "Usaha anggota" },
  { value: "pesantren", label: "Pesantren milik anggota" },
  { value: "profesional", label: "Profesional anggota" },
];

// ─── Form custom (tambah + ubah) ──────────────────────────────────────────────────────────────────
function CustomForm({ slug, initial, onSubmit, pending, error }: {
  slug: string; initial?: ProducerItem["edit"]; pending: boolean; error: string;
  onSubmit: (input: CustomProducerInput) => void;
}) {
  const [name, setName]   = useState(initial?.name ?? "");
  const [wa, setWa]       = useState(initial?.whatsapp ?? "");
  const [detail, setDetail] = useState(initial?.addressDetail ?? "");
  const [wil, setWil]     = useState<WilayahValue>({ provinceId: initial?.provinceId, regencyId: initial?.regencyId, districtId: initial?.districtId, villageId: initial?.villageId });
  const [postal, setPostal] = useState(initial?.postalCode ?? "");
  const [notes, setNotes] = useState(initial?.notes ?? "");
  return (
    <div className="space-y-3">
      <div><Label>Nama produsen <span className="text-destructive">*</span></Label><Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Nama usaha / produsen" /></div>
      <PhoneInput label="WhatsApp" optional value={wa} onChange={setWa} />
      <div className="space-y-1.5"><Label>Alamat</Label>
        <WilayahSelect tenantSlug={slug} defaultValue={wil} onChange={setWil} />
        <Input value={detail} onChange={(e) => setDetail(e.target.value)} placeholder="Jalan, nomor, RT/RW, gedung…" />
        <Input value={postal} onChange={(e) => setPostal(e.target.value)} placeholder="Kode pos (opsional)" className="max-w-40" />
      </div>
      <div><Label>Catatan</Label><Textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={2} /></div>
      {error && <p className="text-sm text-destructive">{error}</p>}
      <DialogFooter>
        <CanSave module="toko"><Button disabled={pending} onClick={() => onSubmit({ name, whatsapp: wa, addressDetail: detail, provinceId: wil.provinceId, regencyId: wil.regencyId, districtId: wil.districtId, villageId: wil.villageId, postalCode: postal, notes })}>
          {pending ? "Menyimpan…" : "Simpan"}
        </Button></CanSave>
      </DialogFooter>
    </div>
  );
}

// ─── Halaman ──────────────────────────────────────────────────────────────────────────────────────
export function ProducerManageClient({ slug, internal, internalProductCount, items }: {
  slug: string; internal: ProducerView; internalProductCount: number; items: ProducerItem[];
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState("");
  const [addOpen, setAddOpen] = useState(false);
  const [editing, setEditing] = useState<ProducerItem | null>(null);
  const [limitFor, setLimitFor] = useState<ProducerItem | null>(null);
  const [shareFor, setShareFor] = useState<ProducerItem | null>(null);
  const [courierFor, setCourierFor] = useState<ProducerItem | null>(null);

  // Tambah dari anggota
  const [sourceType, setSourceType] = useState<ProducerSourceKind>("usaha");
  const [options, setOptions] = useState<ComboboxOption[]>([]);
  const [sourceId, setSourceId] = useState("");
  const [memberNotes, setMemberNotes] = useState("");
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const seq = useRef(0);

  function search(q: string, type: ProducerSourceKind = sourceType) {
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(async () => {
      const mine = ++seq.current;
      try {
        const res = await fetch(`/api/ref/producer-sources?slug=${encodeURIComponent(slug)}&type=${type}&q=${encodeURIComponent(q)}`);
        const data = await res.json() as { items?: { id: string; name: string; ownerName: string; hasContact: boolean }[] };
        if (mine !== seq.current) return; // respons lama
        setOptions((data.items ?? []).map((i) => ({ value: i.id, label: `${i.name} — pemilik: ${i.ownerName}${i.hasContact ? "" : " (belum ada kontak)"}` })));
      } catch { /* diam — daftar kosong */ }
    }, 250);
  }

  function resetAdd() { setSourceId(""); setOptions([]); setMemberNotes(""); setError(""); }
  function openAdd() { resetAdd(); setAddOpen(true); search("", "usaha"); setSourceType("usaha"); }

  function run(fn: () => Promise<{ success: boolean; error?: string }>, after?: () => void) {
    setError("");
    start(async () => {
      const res = await fn();
      if (!res.success) { setError(res.error ?? "Gagal."); return; }
      after?.();
      router.refresh();
    });
  }

  return (
    <div className="space-y-4">
      <p className="text-xs text-muted-foreground">
        Produk yang tidak diberi produsen khusus otomatis memakai produsen <b>internal</b> di atas (tenant sendiri).
      </p>

      <div className="flex items-center justify-between">
        <h2 className="text-sm font-semibold">Produsen ({items.length + 1})</h2>
        <Button size="sm" onClick={openAdd}><Plus className="h-4 w-4 mr-1" /> Tambah Produsen</Button>
      </div>

      <ResponsiveTable
        rows={[{ view: internal, productCount: internalProductCount } as ProducerItem, ...items]}
        rowKey={(it) => it.view.id ?? "internal"}
        columns={[
          { key: "name", header: "Produsen", card: "title", className: "min-w-44", cell: (it) => <ProducerName v={it.view} /> },
          { key: "contact", header: "Kontak", cell: (it) => <ProducerContact v={it.view} /> },
          { key: "address", header: "Alamat", className: "min-w-44", cell: (it) => <ProducerAddressText v={it.view} /> },
          { key: "count", header: "Produk", cell: (it) => <span className="whitespace-nowrap text-muted-foreground">{it.productCount} produk</span> },
          { key: "actions", header: "", card: "actions", cell: (it) => it.view.kind === "internal" ? null : (
          <div className="flex min-w-64 flex-wrap justify-end gap-2">
            <Button size="sm" variant="outline" onClick={() => { setError(""); setEditing(it); }}>Ubah</Button>
            <Button size="sm" variant="outline" onClick={() => setCourierFor(it)}>
              Kurir{it.couriers ? ` (${it.couriers.length})` : ""}
            </Button>
            {it.view.kind === "member" && (
              <Button size="sm" variant="outline" onClick={() => setLimitFor(it)}>
                Batas produk: {it.terms.productLimit ?? "tanpa batas"}
              </Button>
            )}
            {it.view.kind === "member" && (
              <Button size="sm" variant="outline" onClick={() => setShareFor(it)}>
                Bagi hasil: {it.terms.sharePercent ? `${it.terms.sharePercent}%` : "belum diatur"}
              </Button>
            )}
            {it.terms.brand && <span className="self-center text-xs text-muted-foreground">{it.terms.brand}</span>}
            <Button size="sm" variant="outline" disabled={pending} onClick={() => run(() => toggleProducerActiveAction(slug, it.view.id as string))}>
              {it.view.isActive ? "Nonaktifkan" : "Aktifkan"}
            </Button>
            {it.portal && (it.portal.granted ? (
              <Button size="sm" variant="outline" disabled={pending}
                onClick={() => { if (window.confirm(`Cabut akses login "${it.view.name}"? Produknya tetap dijual.`)) run(() => revokeProducerLoginAction(slug, it.view.id as string)); }}>
                Cabut akses login
              </Button>
            ) : (
              <Button size="sm" variant="outline" disabled={pending || !it.portal.ownerHasAccount || !it.view.isActive}
                title={!it.portal.ownerHasAccount ? "Anggota ini belum mengklaim akunnya (Pending Claim) — klaim akun dulu" : !it.view.isActive ? "Aktifkan produsen dulu" : "Izinkan pemilik masuk ke portal untuk melihat produknya"}
                onClick={() => run(() => grantProducerLoginAction(slug, it.view.id as string))}>
                Beri akses login
              </Button>
            ))}
            <Can action="delete" module="toko">
              <Button size="sm" variant="outline" disabled={pending || it.productCount > 0}
                title={it.productCount > 0 ? "Dipakai produk — nonaktifkan saja" : undefined}
                onClick={() => { if (window.confirm(`Hapus produsen "${it.view.name}"?`)) run(() => deleteProducerAction(slug, it.view.id as string)); }}>
                Hapus
              </Button>
            </Can>
            {it.portal?.granted && <span className="self-center text-xs text-green-700">Akses portal aktif</span>}
            {it.portal && !it.portal.granted && !it.portal.ownerHasAccount && <span className="self-center text-xs text-muted-foreground">Belum klaim akun (Pending Claim)</span>}
          </div>
          ) },
        ]}
      />
      {error && !addOpen && !editing && <p className="text-sm text-destructive">{error}</p>}

      {/* Tambah */}
      <Dialog open={addOpen} onOpenChange={setAddOpen}>
        <DialogContent className="max-w-lg max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Tambah Produsen</DialogTitle>
            <DialogDescription>Pilih dari anggota tenant ini, atau isi manual jika produsennya bukan anggota.</DialogDescription>
          </DialogHeader>
          <Tabs defaultValue="anggota">
            <TabsList><TabsTrigger value="anggota">Dari Anggota</TabsTrigger><TabsTrigger value="custom">Custom</TabsTrigger></TabsList>
            <TabsContent value="anggota" className="space-y-3 pt-3">
              <div><Label>Jenis</Label>
                <Combobox options={SOURCE_OPTIONS} value={sourceType} onValueChange={(v) => { const t = (v || "usaha") as ProducerSourceKind; setSourceType(t); setSourceId(""); setOptions([]); search("", t); }} />
              </div>
              <div><Label>Pilih</Label>
                <Combobox options={options} value={sourceId} onValueChange={setSourceId} onSearchChange={(q) => search(q)} placeholder="Cari nama / pemilik…" emptyText="Tidak ditemukan di anggota tenant ini." />
              </div>
              <div><Label>Catatan</Label><Textarea value={memberNotes} onChange={(e) => setMemberNotes(e.target.value)} rows={2} /></div>
              {error && <p className="text-sm text-destructive">{error}</p>}
              <DialogFooter>
                <CanSave module="toko"><Button disabled={pending || !sourceId} onClick={() => run(() => createMemberProducerAction(slug, { sourceType, sourceId, notes: memberNotes }), () => setAddOpen(false))}>
                  {pending ? "Menyimpan…" : "Simpan"}
                </Button></CanSave>
              </DialogFooter>
            </TabsContent>
            <TabsContent value="custom" className="pt-3">
              <CustomForm slug={slug} pending={pending} error={error}
                onSubmit={(input) => run(() => createCustomProducerAction(slug, input), () => setAddOpen(false))} />
            </TabsContent>
          </Tabs>
        </DialogContent>
      </Dialog>

      {/* Kurir pilihan produsen (§ 25) */}
      <Dialog open={!!courierFor} onOpenChange={(o) => !o && setCourierFor(null)}>
        <DialogContent className="max-w-lg max-h-[85vh] overflow-y-auto">
          {courierFor && (
            <>
              <DialogHeader>
                <DialogTitle>Kurir: {courierFor.view.name}</DialogTitle>
                <DialogDescription>
                  Hanya kurir yang dicentang yang ditawarkan ke pembeli untuk paket produsen ini. Kosong = ikut daftar kurir di pengaturan add-on RajaOngkir.
                </DialogDescription>
              </DialogHeader>
              <CourierForm key={courierFor.view.id as string} initial={courierFor.couriers}
                onSave={(c) => setProducerCouriersAction(slug, courierFor.view.id as string, c)}
                onDone={() => setCourierFor(null)} />
            </>
          )}
        </DialogContent>
      </Dialog>

      <Dialog open={!!shareFor} onOpenChange={(o) => !o && setShareFor(null)}>
        <DialogContent className="max-w-sm">
          {shareFor && (
            <>
              <DialogHeader>
                <DialogTitle>Bagi hasil: {shareFor.view.name}</DialogTitle>
                <DialogDescription>Wajib diisi agar produsen bisa menambah produk dan membuat voucher sendiri.</DialogDescription>
              </DialogHeader>
              <SharePercentForm key={shareFor.view.id as string} initial={shareFor.terms.sharePercent}
                onSave={(p) => setProducerSharePercentAction(slug, shareFor.view.id as string, p)}
                onDone={() => { setShareFor(null); router.refresh(); }} />
              {shareFor.shareHistory.length > 0 && (
                <div className="space-y-1 border-t border-border pt-3">
                  <p className="text-xs font-medium">Riwayat perubahan</p>
                  <ul className="space-y-0.5 text-[11px] text-muted-foreground">
                    {shareFor.shareHistory.map((h, i) => (
                      <li key={i}>
                        {new Date(h.at).toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric" })} · {h.oldPercent === null ? "ditetapkan" : `${h.oldPercent}%`} → <b className="text-foreground">{h.newPercent}%</b>{h.by ? ` · oleh ${h.by}` : ""}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </>
          )}
        </DialogContent>
      </Dialog>

      <Dialog open={!!limitFor} onOpenChange={(o) => !o && setLimitFor(null)}>
        <DialogContent className="max-w-sm">
          {limitFor && (
            <>
              <DialogHeader>
                <DialogTitle>Batas produk: {limitFor.view.name}</DialogTitle>
                <DialogDescription>Produsen hasil pengajuan mulai dari 3 produk. Naikkan bila tokonya ramai.</DialogDescription>
              </DialogHeader>
              <ProductLimitForm key={limitFor.view.id as string} initial={limitFor.terms.productLimit} used={limitFor.productCount}
                onSave={(l) => setProducerProductLimitAction(slug, limitFor.view.id as string, l)}
                onDone={() => { setLimitFor(null); router.refresh(); }} />
            </>
          )}
        </DialogContent>
      </Dialog>

      {/* Ubah */}
      <Dialog open={!!editing} onOpenChange={(o) => !o && setEditing(null)}>
        <DialogContent className="max-w-lg max-h-[85vh] overflow-y-auto">
          {editing && (
            <>
              <DialogHeader>
                <DialogTitle>Ubah Produsen</DialogTitle>
                <DialogDescription>
                  {editing.view.kind === "member" ? "Produsen anggota: hanya catatan yang bisa diubah (data lain mengikuti profil anggota). Untuk ganti sumber, buat produsen baru." : "Produsen custom."}
                </DialogDescription>
              </DialogHeader>
              {editing.view.kind === "member" ? (
                <MemberNotesForm initial={editing.edit.notes} pending={pending} error={error}
                  onSubmit={(notes) => run(() => updateProducerAction(slug, editing.view.id as string, { name: editing.view.name, notes }), () => setEditing(null))} />
              ) : (
                <CustomForm slug={slug} initial={editing.edit} pending={pending} error={error}
                  onSubmit={(input) => run(() => updateProducerAction(slug, editing.view.id as string, input), () => setEditing(null))} />
              )}
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

function MemberNotesForm({ initial, onSubmit, pending, error }: { initial: string; pending: boolean; error: string; onSubmit: (notes: string) => void }) {
  const [notes, setNotes] = useState(initial);
  return (
    <div className="space-y-3">
      <div><Label>Catatan</Label><Textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={3} /></div>
      {error && <p className="text-sm text-destructive">{error}</p>}
      <DialogFooter><CanSave module="toko"><Button disabled={pending} onClick={() => onSubmit(notes)}>{pending ? "Menyimpan…" : "Simpan"}</Button></CanSave></DialogFooter>
    </div>
  );
}
