"use client";

import { useRef, useState, useTransition } from "react";
import { Briefcase, MapPin, MessageCircle } from "lucide-react";
import { Combobox } from "@/components/ui/combobox";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { ImageWithFallback } from "@/components/ui/image-with-fallback";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { PhoneInput } from "@/components/ui/phone-input";
import { Turnstile } from "@/components/ui/turnstile";
import { sendProgramInquiryAction } from "@/app/(public)/[tenant]/program-actions";

type Card = {
  id: string; categoryId: string; offer: string; businessId: string; name: string;
  logoUrl: string | null; coverUrl: string | null; regency: string | null; hasWa: boolean;
  ownerName: string | null; ownerPhoto: string | null;
};
type Props = {
  slug: string; baseUrl: string; programSlug: string; showBusinessLink: boolean; turnstileKey: string | null;
  categories: { id: string; name: string }[]; cards: Card[];
};

const FILTER_CLASS = "h-10 rounded-full px-4 text-sm";
const PAGE_SIZE = 24;

export function ProgramPublic({ slug, baseUrl, programSlug, showBusinessLink, turnstileKey, categories, cards }: Props) {
  const [categoryId, setCategoryId] = useState("");
  const [region, setRegion] = useState("");
  const [openId, setOpenId] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const [asking, setAsking] = useState(false);
  const top = useRef<HTMLDivElement>(null);
  const regions = [...new Set(cards.map((c) => c.regency).filter((r): r is string => !!r))].sort();
  const shown = cards.filter((c) => (!categoryId || c.categoryId === categoryId) && (!region || c.regency === region));
  const categoryName = (id: string) => categories.find((c) => c.id === id)?.name ?? "";
  const opened = cards.find((c) => c.id === openId);
  const totalPages = Math.max(1, Math.ceil(shown.length / PAGE_SIZE));
  const current = Math.min(page, totalPages);
  const goTo = (n: number) => { setPage(n); top.current?.scrollIntoView({ behavior: "smooth" }); };

  const actions = (c: Card, size: string) => (
    <>
      {c.hasWa && (
        <a href={`/api/program/wa?slug=${slug}&id=${c.id}`} target="_blank" rel="noopener noreferrer nofollow" className={`btn btn-primary ${size}`}>
          <MessageCircle className="h-4 w-4" /> WhatsApp
        </a>
      )}
      {showBusinessLink && <a href={`${baseUrl}/usaha/${c.businessId}`} className={`btn btn-ghost ${size}`}>Lihat usaha</a>}
    </>
  );

  return (
    <div className="space-y-10">
      <div ref={top} className="scroll-mt-24 space-y-4">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <div className="sm:w-72">
            <Combobox className={FILTER_CLASS} value={categoryId} onValueChange={(v) => { setCategoryId(v); setPage(1); }} clearable
              placeholder={`Semua kategori (${cards.length})`} searchPlaceholder="Cari kategori"
              options={categories.map((c) => ({ value: c.id, label: `${c.name} (${cards.filter((k) => k.categoryId === c.id).length})` }))} />
          </div>
          {regions.length > 1 && (
            <div className="sm:w-64">
              <Combobox className={FILTER_CLASS} value={region} onValueChange={(v) => { setRegion(v); setPage(1); }} clearable
                placeholder="Semua daerah" searchPlaceholder="Cari kabupaten/kota"
                options={regions.map((r) => ({ value: r, label: r }))} />
            </div>
          )}
          <p className="text-sm text-muted-foreground sm:ml-auto">{shown.length} penawaran</p>
        </div>

        {shown.length === 0 ? (
          <div className="flex flex-col items-center rounded-xl border border-border py-16 text-center">
            <Briefcase className="mb-3 h-10 w-10 text-muted-foreground/30" />
            <p className="text-sm text-muted-foreground">Belum ada peserta di sini.</p>
          </div>
        ) : (
          <ul className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 lg:grid-cols-4">
            {shown.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE).map((c) => (
              <li key={c.id} className="group flex flex-col overflow-hidden rounded-xl border border-border transition-all hover:border-primary/30 hover:shadow-md">
                <button type="button" onClick={() => setOpenId(c.id)} className="flex flex-1 flex-col text-left">
                  <div className="relative flex aspect-video w-full items-center justify-center overflow-hidden bg-muted/30">
                    {c.coverUrl ? (
                      <>
                        <ImageWithFallback src={c.coverUrl} alt="" fill className="object-cover" unoptimized />
                        {c.logoUrl && (
                          <span className="absolute bottom-2 left-2 z-10 h-9 w-9 overflow-hidden rounded-lg border border-border bg-background/95 shadow-sm">
                            <ImageWithFallback src={c.logoUrl} alt="" fill className="object-contain p-1" unoptimized />
                          </span>
                        )}
                      </>
                    ) : c.logoUrl ? (
                      <ImageWithFallback src={c.logoUrl} alt="" fill className="object-contain px-4 pb-3 pt-8" unoptimized />
                    ) : (
                      <Briefcase className="h-10 w-10 text-muted-foreground/30" />
                    )}
                    <span className="absolute right-2 top-2 z-10 max-w-[90%] truncate rounded-full bg-black/60 px-2 py-0.5 text-xs text-white">{categoryName(c.categoryId)}</span>
                  </div>
                  <div className="flex w-full flex-1 flex-col gap-1.5 p-3 sm:p-4">
                    <p className="line-clamp-2 text-sm font-semibold leading-snug transition-colors group-hover:text-primary">{c.name}</p>
                    <p className="line-clamp-3 text-xs text-muted-foreground">{c.offer}</p>
                    {c.regency && (
                      <p className="flex items-center gap-1 text-xs text-muted-foreground"><MapPin size={11} className="shrink-0" />{c.regency}</p>
                    )}
                    {c.ownerName && (
                      <div className="mt-auto flex items-center gap-1.5 border-t border-border/50 pt-2">
                        {c.ownerPhoto ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={c.ownerPhoto} alt="" className="h-[18px] w-[18px] rounded-full object-cover" />
                        ) : (
                          <span className="flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded-full bg-primary/10 text-[9px] font-bold text-primary">
                            {c.ownerName.split(" ").slice(0, 2).map((w) => w[0]).join("").toUpperCase()}
                          </span>
                        )}
                        <p className="truncate text-xs text-muted-foreground">{c.ownerName}</p>
                      </div>
                    )}
                  </div>
                </button>
                {c.hasWa && (
                  <div className="px-3 pb-3 sm:px-4 sm:pb-4">
                    <a href={`/api/program/wa?slug=${slug}&id=${c.id}`} target="_blank" rel="noopener noreferrer nofollow" className="btn btn-primary btn-sm btn-full">
                      <MessageCircle className="h-4 w-4" /> WhatsApp
                    </a>
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}

        {totalPages > 1 && (
          <nav className="flex items-center justify-center gap-3 pt-4" aria-label="Halaman">
            <button type="button" disabled={current === 1} onClick={() => goTo(current - 1)} className="btn btn-outline-dark btn-sm disabled:opacity-40">Sebelumnya</button>
            <span className="text-sm text-muted-foreground">Halaman {current} dari {totalPages}</span>
            <button type="button" disabled={current === totalPages} onClick={() => goTo(current + 1)} className="btn btn-outline-dark btn-sm disabled:opacity-40">Berikutnya</button>
          </nav>
        )}
      </div>

      <section id="kebutuhan" className="scroll-mt-24 space-y-3 rounded-xl border border-border p-6 text-center">
        <h2 className="text-lg font-bold">Tidak menemukan layanan/produk yang Anda butuhkan?</h2>
        <p className="text-sm text-muted-foreground">Pengurus akan membantu mencarikannya.</p>
        <button type="button" onClick={() => setAsking(true)} className="btn btn-primary btn-md">Minta pengurus carikan</button>
      </section>

      <Dialog open={!!opened} onOpenChange={(open) => { if (!open) setOpenId(null); }}>
        {/* public-layout: dialog dirender di body, tanpa kelas ini warna tema tenant hilang */}
        <DialogContent className="public-layout max-h-[85vh] overflow-y-auto">
          {opened && (
            <>
              <DialogHeader>
                <DialogTitle>{opened.name}</DialogTitle>
              </DialogHeader>
              <p className="text-xs text-muted-foreground">
                {[categoryName(opened.categoryId), opened.regency, opened.ownerName].filter(Boolean).join(" · ")}
              </p>
              <p className="whitespace-pre-line text-sm">{opened.offer}</p>
              <div className="flex flex-wrap gap-2">{actions(opened, "btn-sm")}</div>
            </>
          )}
        </DialogContent>
      </Dialog>

      <Dialog open={asking} onOpenChange={setAsking}>
        {/* Klik di luar tidak menutup: isian jangan hilang karena salah sentuh */}
        <DialogContent className="public-layout max-h-[90vh] overflow-y-auto" onInteractOutside={(e) => e.preventDefault()}>
          <DialogHeader>
            <DialogTitle>Minta pengurus carikan</DialogTitle>
          </DialogHeader>
          <InquiryForm slug={slug} programSlug={programSlug} categories={categories} turnstileKey={turnstileKey} />
        </DialogContent>
      </Dialog>
    </div>
  );
}

function InquiryForm({ slug, programSlug, categories, turnstileKey }: Pick<Props, "slug" | "programSlug" | "categories" | "turnstileKey">) {
  const [token, setToken] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [v, setV] = useState({ categoryId: "", name: "", whatsapp: "", message: "", hp_field: "" });
  const [state, setState] = useState<{ sent?: boolean; error?: string }>({});
  const [pending, start] = useTransition();
  const set = (patch: Partial<typeof v>) => setV((x) => ({ ...x, ...patch }));

  return (
    <div className="space-y-3">
      {state.sent ? (
        <p className="text-sm">Terima kasih. Pengurus akan mencarikan dan menghubungi Anda lewat WhatsApp.</p>
      ) : (
        <form className="space-y-3 text-sm" onSubmit={(e) => {
          e.preventDefault();
          start(async () => {
            const res = await sendProgramInquiryAction(slug, { programSlug, ...v, token });
            // Token hanya berlaku sekali
            if (!res.ok) { setToken(""); setAttempt((n) => n + 1); }
            setState(res.ok ? { sent: true } : { error: res.error });
          });
        }}>
          <Combobox options={categories.map((c) => ({ value: c.id, label: c.name }))} value={v.categoryId}
            onValueChange={(categoryId) => set({ categoryId })} placeholder="Kategori (boleh dikosongkan)" clearable />
          <Input value={v.name} maxLength={80} placeholder="Nama Anda / lembaga *" onChange={(e) => set({ name: e.target.value })} />
          <PhoneInput label="Nomor WhatsApp" required value={v.whatsapp} onChange={(whatsapp) => set({ whatsapp })} />
          <Textarea value={v.message} maxLength={1000} rows={4} placeholder="Layanan/produk yang Anda cari *" onChange={(e) => set({ message: e.target.value })} />
          <input type="text" tabIndex={-1} autoComplete="off" aria-hidden="true" className="hidden" name="hp_field"
            value={v.hp_field} onChange={(e) => set({ hp_field: e.target.value })} />
          <p className="text-xs text-muted-foreground">Nama dan nomor Anda hanya diteruskan ke pengurus, disimpan paling lama 6 bulan.</p>
          {turnstileKey && <Turnstile key={attempt} siteKey={turnstileKey} action="program-inquiry" onToken={setToken} />}
          {state.error && <p className="text-red-600" role="alert">{state.error}</p>}
          <button type="submit" disabled={pending || (!!turnstileKey && !token)} className="btn btn-primary btn-md">{pending ? "Mengirim..." : "Kirim permintaan"}</button>
        </form>
      )}
    </div>
  );
}
