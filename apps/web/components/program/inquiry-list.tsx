import { displayPhone, toWaDigits } from "@/lib/phone";
import { RemoveInquiry } from "./remove-inquiry";
import { ResponsiveTable } from "@/components/ui/responsive-table";

type Inquiry = { id: string; name: string; whatsapp: string; message: string; createdAt: Date; category: string };

// removeSlug diisi hanya di halaman pengurus
export function InquiryList({ inquiries, removeSlug }: { inquiries: Inquiry[]; removeSlug?: string }) {
  return (
    <div className="space-y-2">
      {inquiries.length > 0 && <p className="text-xs text-muted-foreground">Kiriman publik, belum diverifikasi. Jangan mentransfer uang atau memberikan kode OTP kepada pengirim.</p>}
      <ResponsiveTable
        rows={inquiries} rowKey={(q) => q.id} empty="Belum ada permintaan pencarian."
        columns={[
          { key: "name", header: "Nama", card: "title", className: "min-w-40", cell: (q) => <span className="font-medium">{q.name}</span> },
          { key: "whatsapp", header: "WhatsApp", cell: (q) => <a className="whitespace-nowrap underline" href={`https://wa.me/${toWaDigits(q.whatsapp)}`} target="_blank" rel="noreferrer">{displayPhone(q.whatsapp)}</a> },
          { key: "category", header: "Kategori", cell: (q) => <span className="text-muted-foreground">{q.category}</span> },
          { key: "date", header: "Tanggal", cell: (q) => <span className="whitespace-nowrap text-muted-foreground">{q.createdAt.toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Jakarta" })}</span> },
          { key: "message", header: "Pesan", className: "min-w-64", cell: (q) => <span className="whitespace-pre-line">{q.message}</span> },
          ...(removeSlug ? [{ key: "actions", header: "", card: "actions" as const, cell: (q: Inquiry) => <RemoveInquiry slug={removeSlug} id={q.id} /> }] : []),
        ]}
      />
    </div>
  );
}
