"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { EcosystemPicker } from "@/components/ekosistem/ecosystem-picker";
import { changeOwnPostAction, createPostAction, reportPostAction } from "./actions";

const inputCls = "w-full rounded-md border border-border bg-background px-3 py-2 text-sm";
type Contacts = { whatsapp: boolean; phone: boolean; email: boolean };

export function NewPostForm({ slug, contacts, profileHref }: { slug: string; contacts: Contacts; profileHref: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [terms, setTerms] = useState<string[]>([]);
  const [show, setShow] = useState({ whatsapp: contacts.whatsapp, phone: false, email: false });
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  if (!open) return <button type="button" className="btn btn-primary btn-md" onClick={() => setOpen(true)}>Tulis kebutuhan</button>;

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    start(async () => {
      setError(null);
      const res = await createPostAction(slug, {
        title, body, terms, showWhatsapp: show.whatsapp, showPhone: show.phone, showEmail: show.email,
      });
      if (!res.success) return setError(res.error);
      setTitle(""); setBody(""); setTerms([]); setOpen(false);
      router.refresh();
    });
  };
  const options = ([["whatsapp", "WhatsApp"], ["phone", "Telepon"], ["email", "Email"]] as const).filter(([k]) => contacts[k]);

  return (
    <form onSubmit={submit} className="space-y-3 rounded-xl border border-border p-4">
      <label className="block space-y-1 text-sm font-medium">
        Judul
        <input className={inputCls} value={title} maxLength={80} required disabled={pending}
          onChange={(e) => setTitle(e.target.value)} placeholder="Cth: Cari vendor sablon untuk 200 kaos" />
      </label>
      <div className="space-y-1">
        <p className="text-sm font-medium">Yang dicari (maks. 3)</p>
        <EcosystemPicker direction="need" value={terms} onChange={(v) => setTerms(v.slice(0, 3))} disabled={pending} />
      </div>
      <label className="block space-y-1 text-sm font-medium">
        Keterangan <span className="font-normal text-muted-foreground">(opsional)</span>
        <textarea className={inputCls} rows={3} value={body} maxLength={500} disabled={pending} onChange={(e) => setBody(e.target.value)} />
      </label>
      <fieldset className="space-y-1 text-sm">
        <legend className="font-medium">Hubungi saya lewat</legend>
        {options.map(([key, label]) => (
          <label key={key} className="mr-4 inline-flex items-center gap-1.5">
            <input type="checkbox" checked={show[key]} onChange={(e) => setShow({ ...show, [key]: e.target.checked })} /> {label}
          </label>
        ))}
        {options.length === 0 && (
          <p className="text-muted-foreground">Isi dulu nomor atau email Anda di <a className="underline" href={profileHref}>Edit Profil</a>.</p>
        )}
        <p className="text-xs text-muted-foreground">Kontak yang dicentang terlihat oleh anggota organisasi ini. Tayang 30 hari.</p>
      </fieldset>
      {error && <p className="text-sm text-destructive">{error}</p>}
      <div className="flex gap-2">
        <button type="submit" className="btn btn-primary btn-sm" disabled={pending || options.length === 0}>
          {pending ? "Mengirim…" : "Kirim"}
        </button>
        <button type="button" className="btn btn-ghost btn-sm" onClick={() => setOpen(false)} disabled={pending}>Batal</button>
      </div>
    </form>
  );
}

export function PostActions({ slug, postId, mine, closed, removed, reported }: {
  slug: string; postId: string; mine: boolean; closed: boolean; removed: boolean; reported: boolean;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const run = (fn: () => Promise<{ success: true } | { success: false; error: string }>) => start(async () => {
    setError(null);
    const res = await fn();
    if (!res.success) return setError(res.error);
    router.refresh();
  });

  if (removed) return null;
  return (
    <div className="flex flex-wrap items-center gap-2">
      {mine ? (
        <>
          <button type="button" className="btn btn-ghost btn-xs" disabled={pending}
            onClick={() => run(() => changeOwnPostAction(slug, postId, "extend"))}>
            {closed ? "Tayangkan lagi" : "Perpanjang 30 hari"}
          </button>
          {!closed && (
            <button type="button" className="btn btn-ghost btn-xs" disabled={pending}
              onClick={() => run(() => changeOwnPostAction(slug, postId, "close"))}>Sudah selesai</button>
          )}
        </>
      ) : reported ? <span className="text-xs text-muted-foreground">Sudah Anda laporkan</span> : (
        <button type="button" className="btn btn-ghost btn-xs" disabled={pending}
          onClick={() => { if (confirm("Laporkan kiriman ini ke pengurus?")) run(() => reportPostAction(slug, postId)); }}>
          Laporkan
        </button>
      )}
      {error && <span className="text-xs text-destructive">{error}</span>}
    </div>
  );
}
