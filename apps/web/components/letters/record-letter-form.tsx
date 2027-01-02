"use client";

// Form surat yang DICATAT: surat masuk, dan Data Lama (keluar/masuk). docs/rencana-surat-dokumentasi.md § 4.2
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { createRecordedLetterAction, updateLetterAction } from "@/app/(dashboard)/app/[tenant]/letters/actions";
import { RecipientCombobox, type ContactOption } from "@/components/letters/recipient-combobox";
import { Combobox } from "@/components/ui/combobox";
import { CanSave } from "@/components/dashboard/permission-context";

const today = () => new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Jakarta" });
const EMPTY = {
  typeId: "", letterNumber: "", subject: "", body: "", sender: "", recipient: "",
  letterDate: "", receivedDate: "", agendaNumber: "", contactId: "",
};
export type RecordLetterValues = typeof EMPTY;

type Props = {
  slug:        string;
  direction:   "incoming" | "outgoing";
  isArchive:   boolean;
  orgName:     string;
  letterTypes: { id: string; name: string }[];
  contacts:    ContactOption[];
  letterId?:   string;                 // diisi = mode edit
  initial?:    Partial<RecordLetterValues>;
};

const input = "w-full mt-0.5 rounded border border-input bg-background px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-ring";

export function RecordLetterForm({ slug, direction, isArchive, orgName, letterTypes, contacts: initialContacts, letterId, initial }: Props) {
  const router = useRouter();
  const incoming = direction === "incoming";
  // Data Lama: tanggal sengaja kosong supaya tidak tersimpan sebagai hari ini
  const [form, setForm] = useState<RecordLetterValues>({
    ...EMPTY,
    ...(!isArchive && { letterDate: today(), receivedDate: today() }),
    ...(incoming ? { recipient: isArchive ? orgName : "" } : { sender: orgName }),
    ...initial,
  });
  const [contacts, setContacts] = useState(initialContacts);
  const [files, setFiles] = useState<File[]>([]);
  const [error, setError] = useState("");
  const [savedId, setSavedId] = useState("");   // surat tersimpan tetapi unggahan gagal
  const [pending, startTransition] = useTransition();
  const folder = incoming ? "masuk" : "keluar";

  const set = (field: keyof RecordLetterValues, value: string) => setForm((f) => ({ ...f, [field]: value }));
  const party = incoming ? "sender" : "recipient";

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!form.subject.trim()) { setError("Perihal surat wajib diisi."); return; }
    if (!form[party].trim())  { setError(incoming ? "Pengirim wajib diisi." : "Tujuan surat wajib diisi."); return; }
    if (!form.letterDate)     { setError("Tanggal surat wajib diisi."); return; }
    setError("");

    startTransition(async () => {
      const data = {
        typeId:       form.typeId || null,
        letterNumber: form.letterNumber || null,
        subject:      form.subject.trim(),
        body:         form.body || null,
        sender:       form.sender.trim(),
        recipient:    form.recipient.trim(),
        letterDate:   form.letterDate,
        contactId:    form.contactId || null,
        ...(incoming && { receivedDate: form.receivedDate || null, agendaNumber: form.agendaNumber || null }),
      };
      const res = letterId
        ? await updateLetterAction(slug, letterId, data)
        : await createRecordedLetterAction(slug, direction, data, isArchive);
      if (!res.success) { setError(res.error); return; }

      const id = letterId ?? ("letterId" in res ? String(res.letterId) : "");
      for (const file of files) {
        const body = new FormData();
        body.set("file", file);
        const up = await fetch(`/api/letters/${id}/attachments?slug=${encodeURIComponent(slug)}`, { method: "POST", body }).catch(() => null);
        if (!up?.ok) {
          setSavedId(id);
          setError(`Surat sudah tersimpan, tetapi "${file.name}" gagal diunggah: ${(await up?.json().catch(() => null))?.error ?? "koneksi gagal"}`);
          return;
        }
      }
      router.push(`/app/${slug}/letters/${folder}/${id}`);
      router.refresh();
    });
  }

  return (
    <form onSubmit={handleSubmit} className="max-w-2xl space-y-4">
      {letterTypes.length > 0 && (
        <div>
          <label className="text-xs text-muted-foreground">Jenis Surat</label>
          <Combobox options={letterTypes.map((t) => ({ value: t.id, label: t.name }))} value={form.typeId}
            onValueChange={(v) => set("typeId", v)} placeholder="Pilih jenis…" searchPlaceholder="Cari jenis…" clearable className="mt-0.5 w-full" />
        </div>
      )}

      <div>
        <label className="text-xs text-muted-foreground">{incoming ? "Nomor Surat (dari pengirim)" : "Nomor Surat (sesuai dokumen)"}</label>
        <input type="text" value={form.letterNumber} onChange={(e) => set("letterNumber", e.target.value)}
          placeholder="Ketik persis seperti di surat" className={`${input} font-mono`} />
      </div>

      <div className="grid sm:grid-cols-2 gap-3">
        <div>
          <label className="text-xs text-muted-foreground">Tanggal Surat <span className="text-destructive">*</span></label>
          <input type="date" value={form.letterDate} onChange={(e) => set("letterDate", e.target.value)} className={input} />
        </div>
        {incoming && (
          <div>
            <label className="text-xs text-muted-foreground">Tanggal Diterima</label>
            <input type="date" value={form.receivedDate} onChange={(e) => set("receivedDate", e.target.value)} className={input} />
          </div>
        )}
      </div>

      {incoming && (
        <div>
          <label className="text-xs text-muted-foreground">Nomor Agenda</label>
          <input type="text" value={form.agendaNumber} onChange={(e) => set("agendaNumber", e.target.value)}
            placeholder={isArchive ? "Opsional" : "Kosongkan = otomatis"} className={`${input} font-mono`} />
        </div>
      )}

      <div>
        <label className="text-xs text-muted-foreground">Perihal <span className="text-destructive">*</span></label>
        <input autoFocus type="text" value={form.subject} onChange={(e) => set("subject", e.target.value)} placeholder="Perihal surat" className={input} />
      </div>

      <div>
        <label className="text-xs text-muted-foreground">{incoming ? "Pengirim" : "Kepada"} <span className="text-destructive">*</span></label>
        <RecipientCombobox slug={slug} orgName={orgName}
          placeholder={incoming ? "Ketik nama pengirim / instansi..." : "Ketik nama tujuan / instansi..."} value={form[party]} contacts={contacts}
          onContactCreated={(c) => setContacts((list) => [...list, c])}
          onChange={(d) => setForm((f) => ({ ...f, [party]: d.name, contactId: d.ref?.startsWith("contact:") ? d.ref.slice(8) : "" }))} />
      </div>

      <div>
        <label className="text-xs text-muted-foreground">{incoming ? "Kepada" : "Pengirim"}</label>
        <input type="text" value={incoming ? form.recipient : form.sender}
          onChange={(e) => set(incoming ? "recipient" : "sender", e.target.value)} className={input} />
      </div>

      <div>
        <label className="text-xs text-muted-foreground">Isi / Ringkasan</label>
        <textarea rows={5} value={form.body} onChange={(e) => set("body", e.target.value)}
          placeholder="Ringkasan isi surat (opsional)" className={`${input} resize-y`} />
      </div>

      {!letterId && (
        <div>
          <label className="text-xs text-muted-foreground">Dokumen (opsional, boleh menyusul) — PDF, JPG, atau PNG, maks. 5 MB per berkas</label>
          <input type="file" multiple accept="application/pdf,image/jpeg,image/png" className="mt-1 block text-sm"
            onChange={(e) => setFiles([...(e.target.files ?? [])].slice(0, 10))} />
        </div>
      )}

      {error && <p className="text-sm text-destructive">{error}</p>}

      <div className="flex gap-3 pt-2">
        {savedId ? (
          <Link href={`/app/${slug}/letters/${folder}/${savedId}`} className="rounded-md bg-primary px-6 py-2.5 text-sm font-medium text-primary-foreground">
            Buka surat untuk mengunggah ulang
          </Link>
        ) : (
          <CanSave module="surat"><button type="submit" disabled={pending}
            className="rounded-md bg-primary px-6 py-2.5 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-60">
            {pending ? "Menyimpan..." : letterId ? "Simpan Perubahan" : !incoming ? "Simpan Surat" : isArchive ? "Simpan Data Lama" : "Catat Surat Masuk"}
          </button></CanSave>
        )}
        <button type="button" onClick={() => router.back()} className="rounded-md border border-border px-6 py-2.5 text-sm font-medium hover:bg-muted/40">
          Batal
        </button>
      </div>
    </form>
  );
}
