import { Eye, Mail, MapPin, MessageCircle, Phone } from "lucide-react";
import { displayPhone, toWaDigits } from "@/lib/phone";
import type { MatchCard } from "@/lib/sinergi.server";

export function Card({ card: c, verb, sourceLabel, mine, detailHref }: {
  card: MatchCard; verb: string; sourceLabel: (s: MatchCard["source"]) => string; mine?: boolean; detailHref?: string;
}) {
  return (
    <article className="space-y-2 rounded-xl border border-border bg-background p-4">
      <div>
        <div className="flex items-start justify-between gap-2">
          <p className="font-medium">{c.title}</p>
          {detailHref && (
            <a href={detailHref} className="shrink-0 rounded-md p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
              aria-label={`Lihat detail ${c.title}`} title="Lihat detail">
              <Eye className="h-4 w-4" />
            </a>
          )}
        </div>
        <p className="text-xs text-muted-foreground">
          {sourceLabel(c.source)}
          {c.title !== c.ownerName && ` · ${mine ? "Milik Anda" : c.ownerName}`}
          {c.year && ` · Angkatan ${c.year}${c.year === 1999 && c.period ? ` (${c.period === "awal" ? "Awal" : "Akhir"})` : ""}`}
        </p>
        {c.place && <p className="flex items-center gap-1 text-xs text-muted-foreground"><MapPin className="h-3 w-3" />{c.place}</p>}
      </div>
      {c.terms.length > 0 && <p className="text-sm">
        {verb}: <span className="font-medium">{c.terms.join(", ")}</span>
        {c.fromFieldOnly && verb !== "Bidang" && <span className="text-xs text-muted-foreground"> (dari bidang/profesi)</span>}
      </p>}
      {!!c.mineNames?.length && <p className="text-xs text-muted-foreground">Cocok dengan: {c.mineNames.join(", ")}</p>}
      {!mine && (
        <div className="flex flex-wrap gap-2">
          {c.whatsapp && (
            <a className="btn btn-outline-primary btn-xs" target="_blank" rel="noopener noreferrer"
              href={`https://wa.me/${toWaDigits(c.whatsapp)}`}>
              <MessageCircle className="h-3 w-3" /> WhatsApp
            </a>
          )}
          {c.phone && <a className="btn btn-outline-dark btn-xs" href={`tel:${c.phone}`}><Phone className="h-3 w-3" /> {displayPhone(c.phone)}</a>}
          {c.email && <a className="btn btn-outline-dark btn-xs" href={`mailto:${c.email}`}><Mail className="h-3 w-3" /> Email</a>}
          {!c.whatsapp && !c.phone && !c.email && <p className="text-xs text-muted-foreground">Kontak belum dibuka untuk umum.</p>}
        </div>
      )}
    </article>
  );
}
