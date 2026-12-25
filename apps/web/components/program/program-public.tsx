"use client";

import { useState, useTransition } from "react";
import { MessageCircle } from "lucide-react";
import { Combobox } from "@/components/ui/combobox";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { PhoneInput } from "@/components/ui/phone-input";
import { sendProgramInquiryAction } from "@/app/(public)/[tenant]/program-actions";

type Card = {
  id: string; categoryId: string; offer: string; businessId: string; name: string;
  logoUrl: string | null; coverUrl: string | null; regency: string | null; hasWa: boolean;
};
type Props = {
  slug: string; baseUrl: string; programSlug: string; showBusinessLink: boolean;
  categories: { id: string; name: string }[]; cards: Card[];
};

export function ProgramPublic({ slug, baseUrl, programSlug, showBusinessLink, categories, cards }: Props) {
  const [region, setRegion] = useState("");
  const regions = [...new Set(cards.map((c) => c.regency).filter((r): r is string => !!r))].sort();
  const shown = region ? cards.filter((c) => c.regency === region) : cards;

  return (
    <div className="space-y-10">
      {regions.length > 1 && (
        <div className="max-w-xs">
          <Combobox options={regions.map((r) => ({ value: r, label: r }))} value={region} onValueChange={setRegion}
            placeholder="Semua daerah" searchPlaceholder="Cari kabupaten/kota" clearable />
        </div>
      )}

      {shown.length === 0 && (
        <p className="rounded-lg border border-border p-6 text-sm text-muted-foreground">Belum ada peserta. Sampaikan kebutuhan Anda di bawah.</p>
      )}

      {categories.map((category) => {
        const list = shown.filter((c) => c.categoryId === category.id);
        if (!list.length) return null;
        return (
          <section key={category.id} className="space-y-3">
            <h2 className="text-xl font-bold">{category.name}</h2>
            <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {list.map((c) => (
                <li key={c.id} className="flex flex-col gap-3 rounded-xl border border-border p-4">
                  <div className="flex items-center gap-3">
                    {(c.logoUrl ?? c.coverUrl) && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={(c.logoUrl ?? c.coverUrl)!} alt="" className="h-14 w-14 shrink-0 rounded-lg border border-border object-cover" />
                    )}
                    <div className="min-w-0">
                      <p className="font-semibold leading-snug">{c.name}</p>
                      {c.regency && <p className="text-xs text-muted-foreground">{c.regency}</p>}
                    </div>
                  </div>
                  <p className="flex-1 whitespace-pre-line text-sm">{c.offer}</p>
                  <div className="flex flex-wrap gap-2">
                    {c.hasWa && (
                      <a href={`/api/program/wa?slug=${slug}&id=${c.id}`} target="_blank" rel="noopener noreferrer nofollow" className="btn btn-primary btn-sm">
                        <MessageCircle className="h-4 w-4" /> WhatsApp
                      </a>
                    )}
                    {showBusinessLink && <a href={`${baseUrl}/usaha/${c.businessId}`} className="btn btn-ghost btn-sm">Lihat usaha</a>}
                  </div>
                </li>
              ))}
            </ul>
          </section>
        );
      })}

      <InquiryForm slug={slug} programSlug={programSlug} categories={categories} />
    </div>
  );
}

function InquiryForm({ slug, programSlug, categories }: { slug: string; programSlug: string; categories: Props["categories"] }) {
  const [v, setV] = useState({ categoryId: "", name: "", whatsapp: "", message: "", hp_field: "" });
  const [state, setState] = useState<{ sent?: boolean; hasParticipants?: boolean; error?: string }>({});
  const [pending, start] = useTransition();
  const set = (patch: Partial<typeof v>) => setV((x) => ({ ...x, ...patch }));

  return (
    <section id="kebutuhan" className="max-w-xl space-y-3 rounded-xl border border-border p-4 md:p-6">
      <h2 className="text-xl font-bold">Sampaikan kebutuhan Anda</h2>
      {state.sent ? (
        <p className="text-sm">
          Terima kasih. {state.hasParticipants === false
            ? "Kebutuhan Anda diteruskan ke pengurus untuk dicarikan anggota yang sesuai."
            : "Kebutuhan Anda sudah tercatat dan bisa dilihat peserta. Mereka akan menghubungi lewat WhatsApp."}
        </p>
      ) : (
        <form className="space-y-3 text-sm" onSubmit={(e) => {
          e.preventDefault();
          start(async () => {
            const res = await sendProgramInquiryAction(slug, { programSlug, ...v });
            setState(res.ok ? { sent: true, hasParticipants: res.hasParticipants } : { error: res.error });
          });
        }}>
          <p className="text-muted-foreground">Belum menemukan yang pas? Tulis saja, kami teruskan ke peserta yang sesuai.</p>
          <Combobox options={categories.map((c) => ({ value: c.id, label: c.name }))} value={v.categoryId}
            onValueChange={(categoryId) => set({ categoryId })} placeholder="Jenis kebutuhan *" />
          <Input value={v.name} maxLength={80} placeholder="Nama Anda / lembaga *" onChange={(e) => set({ name: e.target.value })} />
          <PhoneInput label="Nomor WhatsApp" required value={v.whatsapp} onChange={(whatsapp) => set({ whatsapp })} />
          <Textarea value={v.message} maxLength={1000} rows={4} placeholder="Kebutuhan Anda *" onChange={(e) => set({ message: e.target.value })} />
          <input type="text" tabIndex={-1} autoComplete="off" aria-hidden="true" className="hidden" name="hp_field"
            value={v.hp_field} onChange={(e) => set({ hp_field: e.target.value })} />
          <p className="text-xs text-muted-foreground">Nama dan nomor Anda diteruskan ke pengurus dan peserta kategori tersebut, disimpan paling lama 6 bulan.</p>
          {state.error && <p className="text-red-600" role="alert">{state.error}</p>}
          <button type="submit" disabled={pending} className="btn btn-primary btn-md">{pending ? "Mengirim..." : "Kirim kebutuhan"}</button>
        </form>
      )}
    </section>
  );
}
