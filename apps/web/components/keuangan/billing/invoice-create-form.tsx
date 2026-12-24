"use client";

import { useState, useTransition, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { Plus, Trash2, Loader2 } from "lucide-react";
import { PhoneInput } from "@/components/ui/phone-input";
import { MemberNameAutocomplete, type SelectedMember } from "@/components/keuangan/member-name-autocomplete";
import type { CustomFormField } from "@/lib/event-custom-form";
import {
  createInvoiceAction,
  previewInvoiceVoucherAction,
  searchBillingProductsAction,
  searchBillingPaidTicketsAction,
  searchBillingCampaignsAction,
  type InvoiceItemInput,
} from "@/app/(dashboard)/app/[tenant]/finance/billing/actions";
import { CanSave } from "@/components/dashboard/permission-context";

type Props = { slug: string };

// Field _ (bawah) murni state UI untuk item bertipe "ticket" — di-strip sebelum dikirim ke
// server, dipaketkan jadi JSON string di kolom `description` (kontrak sama dengan
// cart_items.notes yang dipakai addEventTicketToCartAction, lihat lib/event-custom-form.ts
// `TicketAttendeeData`). Tanpa ini, event_registrations hasil konfirmasi invoice manual admin
// akan salah — attendeeName jatuh ke nama tiket, bukan nama peserta sesungguhnya.
type ItemLocal = InvoiceItemInput & {
  _key: string;
  _ticketEnableCustomForm?: boolean;
  _ticketCustomFields?:     CustomFormField[];
  _attendeeName?:           string;
  _attendeePhone?:          string;
  _attendeeEmail?:          string;
  _customFieldAnswers?:     Record<string, string>;
};

const ITEM_TYPE_LABELS: Record<string, string> = {
  product:  "Produk",
  ticket:   "Tiket",
  donation: "Donasi",
  custom:   "Lainnya",
};

function formatRp(n: number) {
  return new Intl.NumberFormat("id-ID").format(n);
}

function newItem(): ItemLocal {
  return {
    _key:      crypto.randomUUID(),
    itemType:  "custom",
    name:      "",
    unitPrice: 0,
    quantity:  1,
  };
}

// ── CatalogItemAutocomplete Sub-component ────────────────────────────────────

type CatalogOption = {
  id:                string;
  name:              string;
  price:             number;
  enableCustomForm?: boolean;
  customFormFields?: CustomFormField[];
};

function CatalogItemAutocomplete({
  slug,
  type,
  value,
  onChange,
  onSelectOption,
  placeholder,
  required,
}: {
  slug: string;
  type: "product" | "ticket" | "donation";
  value: string;
  onChange: (val: string) => void;
  onSelectOption: (opt: CatalogOption | null) => void;
  placeholder?: string;
  required?: boolean;
}) {
  const [open, setOpen]       = useState(false);
  const [results, setResults] = useState<CatalogOption[]>([]);
  const [loading, setLoading] = useState(false);
  const containerRef          = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  async function fetchResults(q: string) {
    setLoading(true);
    try {
      const res =
        type === "product"
          ? await searchBillingProductsAction(slug, q)
          : type === "ticket"
            ? await searchBillingPaidTicketsAction(slug, q)
            : await searchBillingCampaignsAction(slug, q);

      if (res.success) {
        setResults(res.data);
        setOpen(true);
      } else {
        setResults([]);
      }
    } catch {
      setResults([]);
    } finally {
      setLoading(false);
    }
  }

  const typeLabel = type === "product" ? "produk" : type === "ticket" ? "tiket" : "campaign donasi";

  return (
    <div ref={containerRef} className="relative w-full">
      <input
        type="text"
        value={value}
        onChange={(e) => {
          onChange(e.target.value);
          onSelectOption(null);
          fetchResults(e.target.value);
        }}
        onFocus={() => {
          fetchResults(value);
        }}
        placeholder={
          placeholder ??
          (type === "product"
            ? "Cari nama produk..."
            : type === "ticket"
              ? "Cari tiket event..."
              : "Cari campaign donasi...")
        }
        className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-ring"
        required={required}
      />
      {open && (
        <div className="absolute z-50 mt-1 max-h-52 w-full overflow-auto rounded-md border border-border bg-popover py-1 shadow-md text-popover-foreground">
          {loading ? (
            <div className="flex items-center gap-2 p-3 text-xs text-muted-foreground">
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              Mencari {typeLabel}...
            </div>
          ) : results.length === 0 ? (
            <div className="p-3 text-xs text-muted-foreground text-center">
              Tidak ada {typeLabel} ditemukan. Ketik nama kustom di atas.
            </div>
          ) : (
            results.map((r) => (
              <button
                key={r.id}
                type="button"
                className="w-full text-left px-3 py-2 text-xs hover:bg-accent hover:text-accent-foreground flex justify-between items-center"
                onClick={() => {
                  onChange(r.name);
                  onSelectOption(r);
                  setOpen(false);
                }}
              >
                <span className="font-medium truncate pr-2">{r.name}</span>
                <span className="font-mono text-muted-foreground whitespace-nowrap">
                  {r.price > 0 ? `Rp ${formatRp(r.price)}` : "(Nominal Bebas)"}
                </span>
              </button>
            ))
          )}
        </div>
      )}
    </div>
  );
}

export function InvoiceCreateForm({ slug }: Props) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState("");

  // Customer
  const [customerName,  setCustomerName]  = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [customerEmail, setCustomerEmail] = useState("");
  const [memberId,      setMemberId]      = useState<string | null>(null);

  // Items
  const [items, setItems] = useState<ItemLocal[]>([newItem()]);

  // Invoice settings
  const [discount, setDiscount] = useState("");
  const [dueDate,  setDueDate]  = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 3);
    return d.toISOString().slice(0, 10);
  });
  const [notes, setNotes] = useState("");

  // Voucher — preview murni (tidak mengunci/mutasi apa pun), createInvoiceAction SELALU
  // re-validasi dari nol saat submit. Dilepas otomatis kalau subtotal berubah setelah
  // diterapkan (item ditambah/dihapus/diedit) — mencegah nominal diskon yang tampil stale.
  const [voucherInput,   setVoucherInput]   = useState("");
  const [voucherChecking, setVoucherChecking] = useState(false);
  const [voucherError,   setVoucherError]   = useState("");
  const [voucherApplied, setVoucherApplied] = useState<{
    code: string; name: string; totalDiscount: number; subtotalAtApply: number;
  } | null>(null);

  // ── Item helpers ────────────────────────────────────────────────────────────

  function updateItem(key: string, patch: Partial<ItemLocal>) {
    setItems((prev) => prev.map((it) => it._key === key ? { ...it, ...patch } : it));
  }

  function removeItem(key: string) {
    setItems((prev) => prev.filter((it) => it._key !== key));
  }

  // ── Katalog belum terpilih ──────────────────────────────────────────────────
  // Item bertipe produk/tiket/donasi TAPI belum diklik dari hasil pencarian (itemId kosong) —
  // ini bikin voucher target-spesifik selalu gagal cocok ("Voucher tidak berlaku untuk item di
  // keranjang Anda") tanpa penjelasan yang jelas, karena admin mengira sudah pilih produk padahal
  // hanya mengetik teks bebas. Dicek di sini supaya bisa dipakai untuk warning inline DAN guard
  // submit/voucher.
  const unlinkedItems = items.filter(
    (it) => it.itemType !== "custom" && it.name.trim() && !it.itemId,
  );

  // ── Totals ──────────────────────────────────────────────────────────────────

  const subtotal        = items.reduce((s, it) => s + it.unitPrice * it.quantity, 0);
  const discountNum     = parseFloat(discount.replace(/\D/g, "")) || 0;
  const voucherDiscount = voucherApplied && voucherApplied.subtotalAtApply === subtotal ? voucherApplied.totalDiscount : 0;
  const subtotalNet     = subtotal - voucherDiscount;
  const total            = Math.max(0, subtotalNet - discountNum);

  // Lepas voucher secara otomatis kalau subtotal berubah setelah diterapkan (item berubah)
  useEffect(() => {
    if (voucherApplied && voucherApplied.subtotalAtApply !== subtotal) {
      setVoucherApplied(null);
      setVoucherError("Voucher dilepas karena item berubah — silakan terapkan ulang.");
    }
  }, [subtotal, voucherApplied]);

  async function handleApplyVoucher() {
    const code = voucherInput.trim();
    if (!code) return;
    if (unlinkedItems.length > 0) {
      setVoucherError(
        `Item "${unlinkedItems[0].name}" belum dipilih dari hasil pencarian katalog — klik salah satu hasil pencarian di kolom Nama Item, atau ubah tipenya jadi "Lainnya".`,
      );
      return;
    }
    setVoucherChecking(true);
    setVoucherError("");
    try {
      const res = await previewInvoiceVoucherAction(
        slug,
        code,
        items.map(({ _key, _ticketEnableCustomForm, _ticketCustomFields, _attendeeName, _attendeePhone, _attendeeEmail, _customFieldAnswers, ...item }) => item),
        customerPhone.trim() || undefined,
        customerEmail.trim() || undefined,
      );
      if (!res.success) {
        setVoucherError(res.error);
        return;
      }
      if (!res.data.valid) {
        setVoucherError(res.data.error ?? "Voucher tidak valid.");
        return;
      }
      setVoucherApplied({
        code, name: res.data.voucherName ?? code,
        totalDiscount: res.data.totalDiscount ?? 0,
        subtotalAtApply: subtotal,
      });
    } finally {
      setVoucherChecking(false);
    }
  }

  function handleRemoveVoucher() {
    setVoucherApplied(null);
    setVoucherInput("");
    setVoucherError("");
  }

  // ── Submit ──────────────────────────────────────────────────────────────────

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");

    if (unlinkedItems.length > 0) {
      setError(
        `Item "${unlinkedItems[0].name}" belum dipilih dari hasil pencarian katalog — klik salah satu hasil pencarian di kolom Nama Item, atau ubah tipenya jadi "Lainnya".`,
      );
      return;
    }

    startTransition(async () => {
      const res = await createInvoiceAction(slug, {
        customerName:  customerName.trim(),
        customerPhone: customerPhone.trim() || undefined,
        customerEmail: customerEmail.trim() || undefined,
        memberId:      memberId ?? undefined,
        items: items.map((it) => {
          const {
            _key, _ticketEnableCustomForm, _ticketCustomFields,
            _attendeeName, _attendeePhone, _attendeeEmail, _customFieldAnswers,
            ...item
          } = it;

          // Paketkan data peserta jadi JSON di `description` — kontrak SAMA dengan yang
          // dibaca confirmInvoicePaymentAction/verifySubmittedPaymentAction untuk membangun
          // event_registrations (lib/event-custom-form.ts TicketAttendeeData). Tanpa ini,
          // attendeeName akan jatuh ke nama tiket, bukan nama peserta.
          if (item.itemType === "ticket" && item.itemId) {
            return {
              ...item,
              description: JSON.stringify({
                attendeeName:  (_attendeeName || customerName).trim(),
                attendeePhone: _attendeePhone?.trim() || customerPhone.trim() || null,
                attendeeEmail: _attendeeEmail?.trim() || customerEmail.trim() || null,
                customFieldAnswers:
                  _customFieldAnswers && Object.keys(_customFieldAnswers).length > 0
                    ? _customFieldAnswers
                    : null,
              }),
            };
          }
          return item;
        }),
        discount: discountNum || undefined,
        voucherCode: voucherApplied?.code || undefined,
        dueDate,
        notes: notes.trim() || undefined,
      });

      if (res.success) {
        router.push(`/app/${slug}/finance/billing/invoice/${res.data.invoiceId}`);
      } else {
        setError(res.error);
      }
    });
  }

  const inputCls = "w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-ring";
  const labelCls = "block text-sm font-medium mb-1";

  return (
    <form onSubmit={handleSubmit} className="space-y-8 max-w-2xl">

      {/* ── Customer ──────────────────────────────────────────────────────── */}
      <section className="space-y-4">
        <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide">Informasi Customer</h2>
        <div>
          <label className={labelCls}>Nama Customer <span className="text-destructive">*</span></label>
          <MemberNameAutocomplete
            slug={slug}
            value={customerName}
            onChange={setCustomerName}
            onSelectMember={(m: SelectedMember | null) => {
              if (m) {
                setCustomerName(m.name);
                if (m.phone) setCustomerPhone(m.phone);
                if (m.email) setCustomerEmail(m.email);
                setMemberId(m.id);
              } else {
                setMemberId(null);
              }
            }}
            placeholder="Cari dari anggota atau ketik nama..."
            required
          />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <PhoneInput
            label="Nomor HP"
            optional
            value={customerPhone}
            onChange={setCustomerPhone}
          />
          <div>
            <label className={labelCls}>Email</label>
            <input
              type="email"
              value={customerEmail}
              onChange={(e) => setCustomerEmail(e.target.value)}
              placeholder="email@domain.com"
              className={inputCls}
            />
          </div>
        </div>
      </section>

      {/* ── Items ─────────────────────────────────────────────────────────── */}
      <section className="space-y-3">
        <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide">Item Tagihan</h2>

        {items.map((item) => (
          <div key={item._key} className="rounded-lg border border-border p-4 space-y-3">
            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className={labelCls}>Tipe</label>
                <select
                  value={item.itemType}
                  onChange={(e) => {
                    const newType = e.target.value as InvoiceItemInput["itemType"];
                    updateItem(item._key, { itemType: newType, itemId: undefined });
                  }}
                  className={inputCls}
                >
                  {Object.entries(ITEM_TYPE_LABELS).map(([v, l]) => (
                    <option key={v} value={v}>{l}</option>
                  ))}
                </select>
              </div>
              <div className="col-span-2">
                <label className={labelCls}>Nama Item <span className="text-destructive">*</span></label>
                {item.itemType === "product" || item.itemType === "ticket" || item.itemType === "donation" ? (
                  <CatalogItemAutocomplete
                    slug={slug}
                    type={item.itemType}
                    value={item.name}
                    onChange={(val) => updateItem(item._key, { name: val })}
                    onSelectOption={(opt) => {
                      if (opt) {
                        updateItem(item._key, {
                          name:      opt.name,
                          unitPrice: opt.price > 0 ? opt.price : item.unitPrice,
                          itemId:    opt.id,
                          // Data peserta — reset saat ganti tiket (tiket lain = form custom
                          // beda), prefill Nama Peserta dari Nama Customer (kasus umum: buyer
                          // = peserta), admin tetap bisa override.
                          _ticketEnableCustomForm: item.itemType === "ticket" ? (opt.enableCustomForm ?? false) : undefined,
                          _ticketCustomFields:     item.itemType === "ticket" ? (opt.customFormFields ?? []) : undefined,
                          _attendeeName:           item.itemType === "ticket" ? (item._attendeeName || customerName) : item._attendeeName,
                          _customFieldAnswers:     item.itemType === "ticket" ? {} : item._customFieldAnswers,
                        });
                      } else {
                        updateItem(item._key, { itemId: undefined });
                      }
                    }}
                    required
                  />
                ) : (
                  <input
                    type="text"
                    value={item.name}
                    onChange={(e) => updateItem(item._key, { name: e.target.value })}
                    placeholder="mis. Biaya pendaftaran"
                    className={inputCls}
                    required
                  />
                )}
                {item.itemType !== "custom" && item.name.trim() && !item.itemId && (
                  <p className="mt-1 text-xs text-amber-600">
                    ⚠ Belum terhubung ke katalog — klik salah satu hasil pencarian di atas
                    (voucher &amp; validasi harga tidak akan berfungsi untuk item ini).
                  </p>
                )}
              </div>
            </div>
            <div className="grid grid-cols-3 gap-3 items-end">
              <div>
                <label className={labelCls}>Harga Satuan</label>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs text-muted-foreground">Rp</span>
                  <input
                    type="number"
                    min={0}
                    value={item.unitPrice}
                    onChange={(e) => updateItem(item._key, { unitPrice: parseFloat(e.target.value) || 0 })}
                    className="w-full rounded-md border border-input bg-background pl-8 pr-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-ring"
                  />
                </div>
              </div>
              <div>
                <label className={labelCls}>Qty</label>
                <input
                  type="number"
                  min={1}
                  value={item.quantity}
                  onChange={(e) => updateItem(item._key, { quantity: parseInt(e.target.value) || 1 })}
                  className={inputCls}
                />
              </div>
              <div className="flex items-end justify-between">
                <div>
                  <p className="text-xs text-muted-foreground mb-1">Subtotal</p>
                  <p className="text-sm font-semibold tabular-nums">
                    Rp {formatRp(item.unitPrice * item.quantity)}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => removeItem(item._key)}
                  disabled={items.length === 1}
                  className="rounded-md border border-border p-2 text-muted-foreground hover:text-destructive hover:border-destructive disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>

            {/* Data Peserta — wajib untuk item tiket event, supaya event_registrations hasil
                konfirmasi invoice ini punya nama/HP/email peserta yang benar (bukan jatuh ke
                nama tiket) + jawaban formulir tambahan event kalau ada. */}
            {item.itemType === "ticket" && item.itemId && (
              <div className="rounded-md border border-border bg-muted/20 p-3 space-y-3">
                <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">
                  Data Peserta
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className={labelCls}>Nama Peserta <span className="text-destructive">*</span></label>
                    <input
                      type="text"
                      value={item._attendeeName ?? ""}
                      onChange={(e) => updateItem(item._key, { _attendeeName: e.target.value })}
                      placeholder="Nama orang yang akan datang"
                      className={inputCls}
                      required
                    />
                  </div>
                  <PhoneInput
                    label="HP Peserta"
                    optional
                    value={item._attendeePhone ?? ""}
                    onChange={(val) => updateItem(item._key, { _attendeePhone: val })}
                  />
                  <div>
                    <label className={labelCls}>Email Peserta</label>
                    <input
                      type="email"
                      value={item._attendeeEmail ?? ""}
                      onChange={(e) => updateItem(item._key, { _attendeeEmail: e.target.value })}
                      placeholder="email@domain.com"
                      className={inputCls}
                    />
                  </div>
                </div>

                {item._ticketEnableCustomForm && (item._ticketCustomFields?.length ?? 0) > 0 && (
                  <div className="space-y-2.5 pt-2 border-t border-border">
                    <p className="text-xs text-muted-foreground">Formulir tambahan dari event ini:</p>
                    {item._ticketCustomFields!.map((field) => {
                      const answers    = item._customFieldAnswers ?? {};
                      const fieldValue = answers[field.key] ?? "";
                      const setAnswer  = (v: string) =>
                        updateItem(item._key, { _customFieldAnswers: { ...answers, [field.key]: v } });

                      return (
                        <div key={field.key}>
                          <label className={labelCls}>
                            {field.label}
                            {field.required && <span className="text-destructive"> *</span>}
                          </label>
                          {field.type === "select" && field.options && field.options.length > 0 ? (
                            <div className="flex flex-wrap gap-2">
                              {field.options.map((opt) => (
                                <button
                                  key={opt}
                                  type="button"
                                  onClick={() => setAnswer(opt)}
                                  className={`px-3 py-1.5 rounded-full text-sm border transition-colors ${
                                    fieldValue === opt
                                      ? "border-primary bg-primary text-primary-foreground"
                                      : "border-border hover:border-primary/50"
                                  }`}
                                >
                                  {opt}
                                </button>
                              ))}
                            </div>
                          ) : field.type === "datetime" ? (
                            <input
                              type="datetime-local"
                              value={fieldValue}
                              onChange={(e) => setAnswer(e.target.value)}
                              required={field.required}
                              className={inputCls}
                            />
                          ) : (
                            <input
                              type={field.type === "number" ? "number" : "text"}
                              value={fieldValue}
                              onChange={(e) => setAnswer(e.target.value)}
                              placeholder={field.placeholder ?? ""}
                              required={field.required}
                              className={inputCls}
                            />
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </div>
        ))}

        <button
          type="button"
          onClick={() => setItems((prev) => [...prev, newItem()])}
          className="flex items-center gap-2 rounded-md border border-dashed border-border px-4 py-2 text-sm text-muted-foreground hover:text-foreground hover:border-foreground transition-colors w-full justify-center"
        >
          <Plus className="h-4 w-4" />
          Tambah Item
        </button>

        {/* Ringkasan total */}
        <div className="rounded-lg border border-border bg-muted/20 p-4 space-y-2 text-sm">
          <div className="flex justify-between">
            <span className="text-muted-foreground">Subtotal</span>
            <span className="tabular-nums">Rp {formatRp(subtotal)}</span>
          </div>

          {/* Kode Voucher */}
          <div className="py-1">
            {voucherApplied ? (
              <div className="flex items-center justify-between gap-2 rounded-md bg-emerald-50 border border-emerald-200 px-3 py-1.5">
                <span className="text-xs text-emerald-800">
                  Voucher <strong>{voucherApplied.code}</strong> — {voucherApplied.name}
                </span>
                <div className="flex items-center gap-2">
                  <span className="text-xs font-medium text-emerald-800 tabular-nums">−Rp {formatRp(voucherApplied.totalDiscount)}</span>
                  <button type="button" onClick={handleRemoveVoucher} className="text-xs text-emerald-700 hover:text-emerald-900 underline">
                    Hapus
                  </button>
                </div>
              </div>
            ) : (
              <div className="flex gap-2">
                <input
                  type="text"
                  value={voucherInput}
                  onChange={(e) => { setVoucherInput(e.target.value.toUpperCase()); setVoucherError(""); }}
                  onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); void handleApplyVoucher(); } }}
                  placeholder="Kode Voucher (opsional)"
                  className="flex-1 rounded-md border border-input bg-background px-3 py-1.5 text-sm focus:outline-none focus:ring-1 focus:ring-ring"
                />
                <button
                  type="button"
                  onClick={() => void handleApplyVoucher()}
                  disabled={voucherChecking || !voucherInput.trim()}
                  className="rounded-md border border-border px-3 py-1.5 text-xs font-medium hover:bg-muted disabled:opacity-50 whitespace-nowrap"
                >
                  {voucherChecking ? "Memeriksa..." : "Terapkan"}
                </button>
              </div>
            )}
            {voucherError && <p className="mt-1 text-xs text-destructive">{voucherError}</p>}
          </div>

          <div className="flex justify-between items-center">
            <span className="text-muted-foreground">Diskon</span>
            <div className="relative w-36">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs text-muted-foreground">Rp</span>
              <input
                type="text"
                inputMode="numeric"
                value={discount}
                onChange={(e) => setDiscount(e.target.value.replace(/\D/g, ""))}
                placeholder="0"
                className="w-full rounded-md border border-input bg-background pl-8 pr-3 py-1.5 text-sm text-right focus:outline-none focus:ring-1 focus:ring-ring"
              />
            </div>
          </div>
          <div className="flex justify-between font-semibold border-t border-border pt-2">
            <span>Total</span>
            <span className="tabular-nums">Rp {formatRp(total)}</span>
          </div>
        </div>
      </section>

      {/* ── Invoice settings ─────────────────────────────────────────────── */}
      <section className="space-y-4">
        <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide">Pengaturan Invoice</h2>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className={labelCls}>Jatuh Tempo</label>
            <input
              type="date"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
              className={inputCls}
            />
          </div>
        </div>
        <div>
          <label className={labelCls}>Catatan</label>
          <textarea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            rows={3}
            placeholder="Keterangan tambahan (opsional)"
            className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-ring resize-none"
          />
        </div>
      </section>

      {error && <p className="text-sm text-destructive">{error}</p>}

      <div className="flex gap-3">
        <CanSave module="keuangan"><button
          type="submit"
          disabled={pending}
          className="rounded-md bg-primary px-6 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-60"
        >
          {pending ? "Menyimpan..." : "Buat Invoice"}
        </button></CanSave>
        <button
          type="button"
          onClick={() => router.back()}
          className="rounded-md border border-border px-4 py-2 text-sm font-medium hover:bg-muted/40"
        >
          Batal
        </button>
      </div>
    </form>
  );
}
