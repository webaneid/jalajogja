"use client";

// Tombol buka + sebarkan event yang dikabarkan organisasi lain.
import { useState } from "react";

const button = "rounded-md border border-border px-4 py-2 text-sm font-medium hover:bg-muted/40";

export function ShareEvent({ title, url }: { title: string; url: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="mt-4 flex flex-wrap gap-2">
      <a href={url} target="_blank" rel="noopener noreferrer" className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground">
        Buka halaman event
      </a>
      <a href={`https://wa.me/?text=${encodeURIComponent(`${title}\n${url}`)}`} target="_blank" rel="noopener noreferrer" className={button}>
        Bagikan ke WhatsApp
      </a>
      <button type="button" className={button} onClick={() => navigator.clipboard.writeText(url).then(() => setCopied(true))}>
        {copied ? "Tautan tersalin" : "Salin tautan"}
      </button>
    </div>
  );
}
