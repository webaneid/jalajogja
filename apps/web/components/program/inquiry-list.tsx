import { displayPhone, toWaDigits } from "@/lib/phone";

type Inquiry = { id: string; name: string; whatsapp: string; message: string; createdAt: Date; category: string; program?: string };

export function InquiryList({ inquiries }: { inquiries: Inquiry[] }) {
  if (!inquiries.length) return <p className="rounded-lg border border-border p-4 text-sm text-muted-foreground">Belum ada kebutuhan masuk.</p>;
  return (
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
        </li>
      ))}
    </ul>
  );
}
