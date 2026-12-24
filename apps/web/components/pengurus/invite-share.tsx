"use client";

// Kirim link undangan secara manual: salin, atau buka WhatsApp milik admin (bukan gateway).
import { useState } from "react";
import { Check, Copy, MessageCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { toWaDigits } from "@/lib/phone";

export function InviteShare({ url, phone, message }: { url: string; phone?: string | null; message?: string }) {
  const [copied, setCopied] = useState(false);
  const text = encodeURIComponent(message ? `${message} ${url}` : `Assalamu'alaikum, Anda diundang sebagai pengurus. Buka link ini untuk verifikasi akun lalu menerima (berlaku 7 hari): ${url}`);
  const to = phone ? `phone=${toWaDigits(phone)}&` : "";

  return (
    <div className="space-y-2">
      <div className="min-w-0 truncate rounded border border-border bg-muted/30 px-2 py-1.5 font-mono text-xs text-muted-foreground">
        {url}
      </div>
      <div className="flex flex-wrap gap-2">
        <Button type="button" size="sm" variant="outline" className="gap-1.5"
          onClick={() => { void navigator.clipboard.writeText(url); setCopied(true); setTimeout(() => setCopied(false), 2000); }}>
          {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />} {copied ? "Tersalin" : "Salin link"}
        </Button>
        <Button asChild size="sm" variant="outline" className="gap-1.5">
          <a href={`https://api.whatsapp.com/send?${to}text=${text}`} target="_blank" rel="noopener noreferrer">
            <MessageCircle className="h-3.5 w-3.5" /> Buka WhatsApp
          </a>
        </Button>
      </div>
    </div>
  );
}
