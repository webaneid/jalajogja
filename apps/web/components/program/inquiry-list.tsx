import { displayPhone, toWaDigits } from "@/lib/phone";
import { RemoveInquiry } from "./remove-inquiry";

type Inquiry = { id: string; name: string; whatsapp: string; message: string; createdAt: Date; category: string; program?: string };

// removeSlug diisi hanya di halaman pengurus
export function InquiryList({ inquiries, removeSlug }: { inquiries: Inquiry[]; removeSlug?: string }) {
  if (!inquiries.length) return <p className="rounded-lg border border-border p-4 text-sm text-muted-foreground">Belum ada kebutuhan masuk.</p>;
  return (
    <div className="space-y-2">
    <p className="text-xs text-muted-foreground">Kiriman publik, belum diverifikasi. Jangan mentransfer uang atau memberikan kode OTP kepada pengirim.</p>
    <ul className="divide-y divide-border rounded-lg border border-border">
      {inquiries.map((q) => (
        <li key={q.id} className="p-3 text-sm space-y-1">
          <p className="font-medium">
            {q.name} · <a className="underline" href={`https://wa.me/${toWaDigits(q.whatsapp)}`} target="_blank" rel="noreferrer">{displayPhone(q.whatsapp)}</a>
          </p>
          <p className="text-xs text-muted-foreground">
            {q.program ? `${q.program} · ` : ""}{q.category} · {q.createdAt.toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Jakarta" })}
          </p>
          <p className="whitespace-pre-line">{q.message}</p>
          {removeSlug && <RemoveInquiry slug={removeSlug} id={q.id} />}
        </li>
      ))}
    </ul>
    </div>
  );
}
