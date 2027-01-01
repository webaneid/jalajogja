"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  updateLetterAction,
  updateLetterStatusAction,
  createLetterAction,
  getNextLetterNumberAction,
  syncSignatureSlotsAction,
  type SlotInput,
} from "@/app/(dashboard)/app/[tenant]/letters/actions";
import { LetterVariablesPanel } from "@/components/letters/letter-variables-panel";
import { LetterPageEditor } from "@/components/letters/letter-page-editor";
import { RecipientCombobox, type ContactOption, type RecipientSelection } from "./recipient-combobox";
import { SIGNATURE_LAYOUTS, SIGNATURE_LAYOUT_KEYS, type SignatureLayout, type SignatureSlot } from "@/lib/letter-signature-layout";
import { toast } from "sonner";
import { SignatureSlotManager, type AvailableOfficer } from "@/components/letters/signature-slot-manager";
import { CanSave } from "@/components/dashboard/permission-context";

type LetterType = { id: string; name: string; code: string | null; defaultCategory: string };
type Template   = { id: string; name: string; type: string; subject: string | null; body: string | null };
type Officer    = { id: string; name: string; position: string; divisionCode: string | null };

type DefaultValues = {
  letterNumber:    string;
  typeId:          string;
  templateId:      string;
  issuerOfficerId: string;
  subject:         string;
  body:            string;
  sender:          string;
  recipient:       string;
  letterDate:      string;
  status:          "draft" | "sent" | "received" | "archived";
  paperSize:       "A4" | "F4" | "Letter";
  mergeFields:     Record<string, string>;
  attachmentUrls:    string[];
  attachmentLabel:   string;
  signatureLayout:   SignatureLayout;
  signatureShowDate: boolean;
};

type Props = {
  slug:               string;
  letterId:           string | null; // null = create mode
  type:               "outgoing" | "internal";
  letterTypes:        LetterType[];
  templates:          Template[];
  officers:           Officer[];
  contacts:           ContactOption[];
  defaultValues:      DefaultValues;
  orgName:            string;
  availableOfficers:  AvailableOfficer[];
  initialSlots:       SlotInput[];
  signedByParent?: boolean;
};

export function LetterForm({ slug, letterId, type, letterTypes, templates, officers, contacts: initialContacts, defaultValues, orgName, availableOfficers, initialSlots, signedByParent = false }: Props) {
  const router  = useRouter();
  const [form, setForm] = useState(defaultValues);
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();
  const [generatingNum, setGeneratingNum] = useState(false);
  const [contacts, setContacts] = useState<ContactOption[]>(initialContacts);
  const [slots, setSlots] = useState<SlotInput[]>(initialSlots);
  // Sudah ada tanda tangan: isi terkunci, tinggal status dan slot penandatangan lain
  const locked = signedByParent || initialSlots.some((s) => s.signedAt);
  const lockCls = locked ? "opacity-60" : "";

  // Konversi SlotInput[] → SignatureSlot[] untuk display di SignatureSlotManager
  function toDisplaySlots(inputs: SlotInput[]): SignatureSlot[] {
    return inputs.map((inp) => {
      const off = availableOfficers.find((o) => o.officerId === inp.officerId);
      return {
        id:           inp.id,
        order:        inp.order,
        section:      inp.section,
        officerId:    inp.officerId,
        officerName:  off?.name ?? null,
        position:     off?.position ?? null,
        division:     off?.division ?? null,
        role:         inp.role,
        signedAt:     inp.signedAt ?? null,
        qrDataUrl:    null,
        verifyUrl:    null,
        signingToken: null,
      };
    });
  }

  function set(field: keyof DefaultValues, value: unknown) {
    setForm((f) => ({ ...f, [field]: value }));
  }

  function handleSelectTemplate(templateId: string) {
    set("templateId", templateId);
    if (!templateId) return;
    const tpl = templates.find((t) => t.id === templateId);
    if (!tpl) return;
    // Subject: isi jika belum ada (plain text, aman di-trim)
    if (tpl.subject && !form.subject.trim()) {
      set("subject", tpl.subject);
    }
    // Body: selalu terapkan — user secara eksplisit memilih template.
    // Tidak bisa pakai trim() karena body adalah Tiptap JSON, bukan plain text.
    if (tpl.body) {
      set("body", tpl.body);
    }
  }

  async function handleGenerateNumber() {
    setGeneratingNum(true);
    setError("");
    const selectedType   = letterTypes.find((t) => t.id === form.typeId);
    const selectedOfficer = officers.find((o) => o.id === form.issuerOfficerId);
    const res = await getNextLetterNumberAction(slug, type, {
      typeCode:   selectedType?.code ?? null,
      issuerCode: selectedOfficer?.divisionCode ?? null,
      letterDate: form.letterDate || null,
    });
    setGeneratingNum(false);
    if (res.success) {
      set("letterNumber", res.number);
    } else {
      setError(res.error);
    }
  }

  function handleSave(newStatus?: "draft" | "sent" | "archived") {
    setError("");
    if (!form.subject.trim()) { setError("Perihal surat wajib diisi."); return; }
    if (!form.letterDate)     { setError("Tanggal surat wajib diisi."); return; }

    const status = newStatus ?? form.status;
    const data = {
      ...form,
      sender:            orgName,
      typeId:            form.typeId            || null,
      templateId:        form.templateId        || null,
      issuerOfficerId:   form.issuerOfficerId   || null,
      signatureLayout:   form.signatureLayout,
      signatureShowDate: form.signatureShowDate,
      status,
    };

    startTransition(async () => {
      if (locked && letterId !== null) {
        // Salinan yang memakai tanda tangan induk tidak punya slot sendiri
        const synced = signedByParent ? { success: true as const } : await syncSignatureSlotsAction(slug, letterId, slots);
        const res = await updateLetterStatusAction(slug, letterId, status);
        if (!res.success) { setError(res.error); return; }
        set("status", status);
        // Izin "Sendiri" tidak boleh mengatur slot — status tetap tersimpan
        if (!synced.success) setError(synced.error);
        return;
      }
      if (letterId === null) {
        // Create mode — record belum ada di DB
        const res = await createLetterAction(slug, type, data);
        if (res.success) {
          // Sync slot assignments ke DB
          if (slots.length > 0) {
            await syncSignatureSlotsAction(slug, res.letterId, slots);
          }
          if (status !== "draft") {
            const moved = await updateLetterStatusAction(slug, res.letterId, status);
            if (!moved.success) toast.error(`Surat tersimpan sebagai draf. ${moved.error}`);
          }
          const editPath = type === "outgoing"
            ? `/app/${slug}/letters/keluar/${res.letterId}/edit`
            : `/app/${slug}/letters/nota/${res.letterId}/edit`;
          router.push(editPath);
        } else {
          setError(res.error);
        }
      } else {
        const res = await updateLetterAction(slug, letterId, data);
        if (res.success) {
          // Sync slot assignments ke DB
          await syncSignatureSlotsAction(slug, letterId, slots);
          // updateLetterAction tidak menyentuh status
          if (status !== form.status) {
            const moved = await updateLetterStatusAction(slug, letterId, status);
            if (!moved.success) { setError(moved.error); return; }
          }
          set("status", status);
        } else {
          setError(res.error);
        }
      }
    });
  }

  const isSent    = form.status === "sent";
  const fieldCls  = "w-full mt-0.5 rounded border border-input bg-background px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-ring";

  // Filter templates sesuai type surat
  const relevantTemplates = templates.filter((t) => t.type === type);

  return (
    // Sidebar di atas pada layar sedang supaya kertas mendapat lebar penuh
    <div className="flex flex-col gap-6 2xl:grid 2xl:grid-cols-[1fr_280px]">
      {/* Main */}
      <div className="space-y-4">
        {locked && (
          <p className="rounded-md border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
            {signedByParent ? "Surat ini memakai tanda tangan surat induk, isinya terkunci." : "Surat sudah ditandatangani, isinya terkunci. Buat surat baru untuk koreksi."}
          </p>
        )}
        <div inert={locked} className={`space-y-4 ${lockCls}`}>
        {/* Nomor surat */}
        <div>
          <label className="text-xs text-muted-foreground">Nomor Surat</label>
          <div className="flex gap-2 mt-0.5">
            <input
              type="text"
              value={form.letterNumber}
              onChange={(e) => set("letterNumber", e.target.value)}
              placeholder="mis. 001/UD/IKPMJogja/IV/2026"
              className={`flex-1 rounded border border-input bg-background px-3 py-2 text-sm font-mono focus:outline-none focus:ring-1 focus:ring-ring`}
            />
            <button
              type="button"
              onClick={handleGenerateNumber}
              disabled={generatingNum || !form.typeId}
              title={!form.typeId ? "Pilih jenis surat terlebih dahulu" : "Generate nomor surat otomatis"}
              className="rounded border border-border px-3 py-2 text-sm hover:bg-muted/40 disabled:opacity-40 disabled:cursor-not-allowed whitespace-nowrap"
            >
              {generatingNum ? "..." : "Generate"}
            </button>
          </div>
          {!form.typeId ? (
            <p className="text-xs text-amber-600 mt-1">
              Pilih <strong>Jenis Surat</strong> di sidebar terlebih dahulu untuk mengaktifkan generate nomor.
            </p>
          ) : (
            <p className="text-xs text-muted-foreground mt-1">
              Pilih <strong>Yang Mengeluarkan</strong> jika format nomor menggunakan kode divisi.
            </p>
          )}
        </div>

        {/* Perihal */}
        <div>
          <label className="text-xs text-muted-foreground">Perihal <span className="text-destructive">*</span></label>
          <input
            type="text"
            value={form.subject}
            onChange={(e) => set("subject", e.target.value)}
            placeholder="Perihal surat"
            className={fieldCls}
          />
        </div>

        {/* Lampiran */}
        <div>
          <label className="text-xs text-muted-foreground">Lampiran</label>
          <input
            type="text"
            value={form.attachmentLabel}
            onChange={(e) => set("attachmentLabel", e.target.value)}
            placeholder='mis. 1 (satu) berkas, — (jika tidak ada)'
            className={fieldCls}
          />
          <p className="text-xs text-muted-foreground mt-0.5">Teks yang tampil di identitas surat. Kosongkan jika tidak perlu.</p>
        </div>

        {/* Kepada */}
        <div>
          <label className="text-xs text-muted-foreground">Kepada</label>
          <RecipientCombobox
            slug={slug}
            value={form.recipient}
            onChange={(data: RecipientSelection) => {
              set("recipient", data.name);
              // Simpan data penerima lengkap ke mergeFields agar {{recipient.*}} bisa di-resolve
              setForm((f) => ({
                ...f,
                recipient: data.name,
                mergeFields: {
                  ...f.mergeFields,
                  recipient_title:        data.title,
                  recipient_organization: data.organization,
                  recipient_address:      data.address,
                  recipient_phone:        data.phone,
                  recipient_email:        data.email,
                  recipient_ref:          data.ref ?? "",
                },
              }));
            }}
            contacts={contacts}
            onContactCreated={(c) => setContacts((prev) => [...prev, c])}
            orgName={orgName}
          />
        </div>

        </div>

        <div inert={locked} className={lockCls}>
          <LetterVariablesPanel body={form.body} values={form.mergeFields ?? {}} onChange={(next) => set("mergeFields", next)} />
        </div>

        {/* Isi surat: kertas berhalaman */}
        <div>
          <label className="text-xs text-muted-foreground block mb-1">Isi Surat</label>
          <LetterPageEditor
            slug={slug}
            contacts={contacts}
            content={form.body}
            onChange={(json) => set("body", json)}
            editable={!locked}
            data={{
              typeId: form.typeId,
              letterNumber: form.letterNumber,
              subject: form.subject,
              attachmentLabel: form.attachmentLabel,
              letterDate: form.letterDate,
              recipient: form.recipient,
              recipientTitle: form.mergeFields?.recipient_title ?? "",
              recipientOrganization: form.mergeFields?.recipient_organization ?? "",
              paperSize: form.paperSize,
              signatureLayout: form.signatureLayout,
              slots: toDisplaySlots(slots).filter((x) => x.officerId),
            }}
          />
        </div>

        {/* Layout Tanda Tangan — selalu tampil di bawah body */}
        <div className="rounded-lg border border-border overflow-hidden">
          <div className="px-4 py-3 border-b border-border bg-muted/5">
            <p className="text-sm font-medium">Tanda Tangan</p>
          </div>
          <div className="px-4 py-4 space-y-4">
            {/* Kontrol layout + toggle tanggal */}
            <div inert={locked} className={`flex flex-wrap items-center gap-4 ${lockCls}`}>
              <div className="flex items-center gap-2">
                <label className="text-xs text-muted-foreground whitespace-nowrap">Layout:</label>
                <select
                  value={form.signatureLayout}
                  onChange={(e) => set("signatureLayout", e.target.value as SignatureLayout)}
                  className="rounded border border-input bg-background px-2 py-1 text-xs focus:outline-none focus:ring-1 focus:ring-ring"
                >
                  {SIGNATURE_LAYOUT_KEYS.map((key) => (
                    <option key={key} value={key}>{SIGNATURE_LAYOUTS[key].label}</option>
                  ))}
                </select>
              </div>
              <label className="flex items-center gap-1.5 text-xs cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.signatureShowDate}
                  onChange={(e) => set("signatureShowDate", e.target.checked)}
                  className="h-3.5 w-3.5 accent-primary"
                />
                Tampilkan tanggal TTD
              </label>
            </div>

            {/* Slot manager — assign officer per slot + preview layout */}
            <SignatureSlotManager
              mode="form"
              slug={slug}
              letterId={letterId ?? ""}
              layout={form.signatureLayout}
              showDate={form.signatureShowDate}
              dateFormat="masehi"
              hijriOffset={0}
              initialSlots={toDisplaySlots(slots)}
              availableOfficers={availableOfficers}
              isAdmin={true}
              onChange={(newSlots) => setSlots(newSlots)}
            />
            <p className="text-xs text-muted-foreground">
              Pilih pengurus untuk tiap slot di sini. Setelah disimpan, buka <strong>halaman detail</strong> untuk mendapatkan link TTD yang dikirim ke masing-masing penandatangan.
            </p>
          </div>
        </div>

        {error && <p className="text-sm text-destructive">{error}</p>}
      </div>

      {/* Sidebar */}
      <div className="order-first space-y-4 2xl:order-none">
        <div className="rounded-lg border border-border p-4 space-y-3">
          {/* Status badge */}
          <div>
            <p className="text-xs text-muted-foreground mb-1">Status</p>
            <span className={`inline-block rounded-full px-3 py-1 text-xs font-medium
              ${form.status === "draft"    ? "bg-zinc-100 text-zinc-600"     : ""}
              ${form.status === "sent"     ? "bg-blue-100 text-blue-700"     : ""}
              ${form.status === "archived" ? "bg-yellow-100 text-yellow-700" : ""}
            `}>
              {form.status === "draft" ? "Draft" : form.status === "sent" ? "Terkirim" : "Diarsipkan"}
            </span>
          </div>

          <div inert={locked} className={`space-y-3 ${lockCls}`}>
          {/* Tanggal */}
          <div>
            <label className="text-xs text-muted-foreground">Tanggal Surat <span className="text-destructive">*</span></label>
            <input
              type="date"
              value={form.letterDate}
              onChange={(e) => set("letterDate", e.target.value)}
              className={fieldCls}
            />
          </div>

          {/* Jenis surat */}
          {letterTypes.length > 0 && (
            <div>
              <label className="text-xs text-muted-foreground">Jenis Surat</label>
              <select
                value={form.typeId}
                onChange={(e) => set("typeId", e.target.value)}
                className={fieldCls}
              >
                <option value="">— Pilih jenis —</option>
                {letterTypes.map((t) => (
                  <option key={t.id} value={t.id}>{t.name}</option>
                ))}
              </select>
            </div>
          )}

          {/* Yang Mengeluarkan (untuk generate {issuer_code} di nomor surat) */}
          {officers.length > 0 && (
            <div>
              <label className="text-xs text-muted-foreground">Yang Mengeluarkan</label>
              <select
                value={form.issuerOfficerId}
                onChange={(e) => set("issuerOfficerId", e.target.value)}
                className={fieldCls}
              >
                <option value="">— Pilih pengurus —</option>
                {officers.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.name} — {o.position}{o.divisionCode ? ` (${o.divisionCode})` : ""}
                  </option>
                ))}
              </select>
              <p className="text-xs text-muted-foreground mt-1">
                Kode divisi digunakan sebagai <code className="font-mono">{"{issuer_code}"}</code> di format nomor.
              </p>
            </div>
          )}

          {/* Template */}
          {relevantTemplates.length > 0 && (
            <div>
              <label className="text-xs text-muted-foreground">Template Isi Surat</label>
              <select
                value={form.templateId}
                onChange={(e) => handleSelectTemplate(e.target.value)}
                className={fieldCls}
              >
                <option value="">— Tanpa template —</option>
                {relevantTemplates.map((t) => (
                  <option key={t.id} value={t.id}>{t.name}</option>
                ))}
              </select>
              <p className="text-xs text-muted-foreground mt-1">
                Memilih template akan mengisi perihal dan isi surat jika masih kosong.
              </p>
            </div>
          )}
          </div>
        </div>

        {/* Action buttons */}
        <div className="space-y-2">
          {form.status === "draft" && (
            <>
              <CanSave module="surat"><button
                type="button"
                onClick={() => handleSave("draft")}
                disabled={pending}
                className="w-full rounded-md border border-border px-4 py-2.5 text-sm font-medium hover:bg-muted/40 disabled:opacity-60"
              >
                {pending ? "Menyimpan..." : "Simpan Draft"}
              </button></CanSave>
              <button
                type="button"
                onClick={() => handleSave("sent")}
                disabled={pending}
                className="w-full rounded-md bg-primary px-4 py-2.5 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-60"
              >
                {pending ? "Memproses..." : "Kirim Surat"}
              </button>
            </>
          )}
          {form.status === "sent" && (
            <>
              <CanSave module="surat"><button
                type="button"
                onClick={() => handleSave("sent")}
                disabled={pending}
                className="w-full rounded-md border border-border px-4 py-2.5 text-sm font-medium hover:bg-muted/40 disabled:opacity-60"
              >
                {pending ? "Menyimpan..." : "Simpan Perubahan"}
              </button></CanSave>
              {!locked && <CanSave module="surat"><button
                type="button"
                onClick={() => handleSave("draft")}
                disabled={pending}
                className="w-full rounded-md border border-border px-4 py-2.5 text-sm font-medium hover:bg-muted/40 disabled:opacity-60"
              >
                {pending ? "Memproses..." : "Jadikan Draft"}
              </button></CanSave>}
            </>
          )}
          {form.status === "archived" && (
            <>
              <CanSave module="surat"><button
                type="button"
                onClick={() => handleSave("archived")}
                disabled={pending}
                className="w-full rounded-md border border-border px-4 py-2.5 text-sm font-medium hover:bg-muted/40 disabled:opacity-60"
              >
                {pending ? "Menyimpan..." : "Simpan Perubahan"}
              </button></CanSave>
              <button
                type="button"
                onClick={() => handleSave("sent")}
                disabled={pending}
                className="w-full rounded-md bg-primary px-4 py-2.5 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-60"
              >
                {pending ? "Memproses..." : "Aktifkan Kembali"}
              </button>
            </>
          )}

          {form.status !== "archived" && (
            <button
              type="button"
              onClick={() => handleSave("archived")}
              disabled={pending}
              className="w-full rounded-md border border-border px-4 py-2.5 text-sm font-medium text-muted-foreground hover:bg-muted/40 disabled:opacity-60"
            >
              Arsipkan
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
