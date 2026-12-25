"use client";

import { resolveCouriersForGroup } from "@/lib/producer-couriers";
import { AddressPicker } from "@/components/address/address-picker";
import { publicCityLabel } from "@/lib/city-label";
import type { AddressDTO } from "@/lib/address-book";
import { useState, useEffect, useTransition, useCallback, useRef } from "react";
import { useRouter } from "next/navigation";
import { Truck } from "lucide-react";
import {
  checkoutAction,
  previewVoucherAction,
  type CartData,
  type SellerGroup,
  type CheckoutShippingLine,
  type CheckoutShippingData,
  type VoucherPreview,
} from "@/app/(public)/[tenant]/cart/actions";
import { PhoneInput } from "@/components/ui/phone-input";
import { normalizePhone } from "@/lib/phone";
import { isSafeExternalUrl } from "@/lib/safe-url";
import { isFreeShippingMatch, freeShippingRatio, applyFreeShipping } from "@/lib/free-shipping-match";

// ─── Tipe kurir ───────────────────────────────────────────────────────────────

type CourierOption = {
  courier:     string;
  service:     string;
  serviceDesc: string;
  etd:         string;
  cost:        number;
  // Harga SEBELUM diskon gratis-ongkir — hanya terisi kalau ada diskon (untuk tampilan coret).
  // `cost` di atas SUDAH final/terdiskon, dipakai apa adanya untuk total & submit.
  rawCost?:    number;
};

// RajaOngkir v2 response sudah flat — tidak ada nested costs[]
type FlatCourierResult = {
  name:        string;
  code:        string;
  service:     string;
  description: string;
  cost:        number;
  etd:         string;
};

type CityResult = {
  id:             number;
  label:          string; // "BENER, TEGALREJO, YOGYAKARTA, DI YOGYAKARTA, 55243"
  cityName:       string;
  districtName:   string;
  subdistrictName: string;
  provinceName:   string;
  zipCode:        string;
};

function flattenCourierOptions(results: FlatCourierResult[]): CourierOption[] {
  return results
    .map(r => ({
      courier:     r.code,
      service:     r.service,
      serviceDesc: r.description,
      etd:         r.etd || "—",
      cost:        r.cost,
    }))
    .sort((a, b) => a.cost - b.cost);
}

function formatRp(n: number) {
  return "Rp " + new Intl.NumberFormat("id-ID", { maximumFractionDigits: 0 }).format(n);
}

// Copy tombol submit final — khusus keranjang yang berisi tiket event ("kondisi Agenda"),
// supaya framing-nya "bayar"/"selesaikan pendaftaran" bukan istilah generik "buat invoice".
// Keranjang tanpa tiket (produk/donasi saja) tetap pakai copy lama.
function submitLabel(amount: number, hasTicket: boolean): string {
  if (!hasTicket) return `Buat Invoice — ${formatRp(amount)}`;
  return amount <= 0 ? "Selesaikan Pendaftaran" : `Bayar Sekarang — ${formatRp(amount)}`;
}

// ─── Props ────────────────────────────────────────────────────────────────────

export type CheckoutDefaults = { name: string; email: string; phone: string };

type Props = {
  slug:           string;
  cart:           CartData;
  defaults?:      CheckoutDefaults;
  sellerGroups?:  SellerGroup[];
  addonCouriers?: string[];
  /** producerId → kurir pilihan produsen (§ 25); tanpa entri = ikut addonCouriers */
  producerCouriers?: Record<string, string[]>;
  /** Alamat kirim tersimpan milik pembeli yang login (null = tamu / tanpa identitas → form manual seperti biasa). Doc: arsitektur-alamat.md § 18 */
  savedAddresses?: AddressDTO[] | null;
};

// ─── Komponen ─────────────────────────────────────────────────────────────────

export function CheckoutForm({
  slug,
  cart,
  defaults,
  sellerGroups = [],
  addonCouriers = [],
  producerCouriers = {},
  savedAddresses: initialAddresses = null,
}: Props) {
  const router                     = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError]          = useState("");

  const needsShipping = sellerGroups.length > 0;
  const hasTicket      = cart.items.some((i) => i.itemType === "ticket");
  const [step, setStep] = useState<1 | 2 | 3>(1);

  // Step 1 — info pemesan
  const [phone, setPhone] = useState(defaults?.phone ?? "");
  const [email, setEmail] = useState(defaults?.email ?? "");
  const [name,  setName]  = useState(defaults?.name  ?? "");
  const [notes, setNotes] = useState("");

  // Auto-isi via nomor HP — begitu nomor cocok dengan data yang SUDAH ADA (member/profile/
  // riwayat tamu tenant ini), OTP WAJIB dikirim+diverifikasi sebelum Nama/Email/Alamat
  // otomatis terisi. TIDAK ADA reveal data apa pun sebelum OTP benar. Kalau nomor tidak cocok
  // apa pun, langsung lanjut isi manual seperti biasa (status tetap "idle", tidak ada beda
  // perilaku dari sebelumnya). Trigger di BLUR (selesai ngetik), BUKAN tiap keystroke — endpoint
  // ini mengirim WA sungguhan begitu match ditemukan. `verifyToken` = bukti sekali-pakai yang
  // WAJIB dikirim ke checkoutAction — server checkoutAction TETAP re-cek match+token sendiri,
  // status di state ini murni UX, BUKAN proteksi (lihat docs/arsitektur-billing.md § 16).
  const [contactCheck, setContactCheck] = useState<{
    status:        "idle" | "checking" | "found" | "verified" | "failed";
    otp:           string;
    verifyPending: boolean;
    verifyToken?:  string;
    error:         string;
  }>({ status: "idle", otp: "", verifyPending: false, error: "" });
  const lastCheckedPhoneRef = useRef<string>("");

  // Nomor berubah setelah sempat found/verified — reset SEMUANYA, termasuk Nama/Email/Alamat
  // yang mungkin sudah ter-auto-isi dari nomor SEBELUMNYA (cegah invoice terkirim dengan nomor
  // baru tapi identitas nomor lama).
  function handlePhoneChange(next: string) {
    setPhone(next);
    if (contactCheck.status !== "idle") {
      setContactCheck({ status: "idle", otp: "", verifyPending: false, error: "" });
      setName("");
      setEmail("");
      setAddress("");
    }
  }

  // Kirim OTP verifikasi ke nomor yang cocok data existing. Dipakai 3 jalur: blur field HP,
  // tombol "Kirim ulang kode", dan respons `otp_required` dari checkoutAction (server menuntut
  // OTP padahal kolomnya belum sempat muncul — mis. cek di blur gagal teknis).
  async function requestContactOtp(trimmed: string, opts?: { notice?: string }) {
    setContactCheck((c) => ({ ...c, status: c.status === "idle" ? "checking" : c.status, error: "" }));
    try {
      const res  = await fetch("/api/akun/send-otp", {
        method:  "POST",
        headers: { "Content-Type": "application/json" },
        body:    JSON.stringify({ phone: trimmed, type: "checkout_verify", slug }),
      });
      const data = await res.json() as { ok?: boolean; found?: boolean; error?: string };
      if (res.ok && data.ok && data.found) {
        setContactCheck({ status: "found", otp: "", verifyPending: false, error: opts?.notice ?? "" });
      } else if (data.found) {
        // Nomor COCOK tapi OTP gagal terkirim (gateway WA mati/dinonaktifkan, rate limit nomor)
        // — OTP tetap wajib (server menolak tanpa verifikasi), jadi JANGAN diam-diam dianggap
        // "tidak terdaftar": tampilkan kolom OTP + alasan + tombol kirim ulang.
        setContactCheck({ status: "found", otp: "", verifyPending: false, error: data.error ?? "Gagal mengirim kode OTP. Coba kirim ulang." });
      } else if (opts?.notice) {
        // Dipanggil dari otp_required tapi pengiriman gagal tanpa info `found` (mis. rate limit IP)
        setContactCheck({ status: "found", otp: "", verifyPending: false, error: data.error ?? opts.notice });
      } else {
        // Tidak cocok apa pun, ATAU kegagalan teknis sebelum lookup — jangan blokir di sini;
        // kalau ternyata nomor match, server checkoutAction yang menuntut OTP (code otp_required).
        setContactCheck({ status: "idle", otp: "", verifyPending: false, error: "" });
      }
    } catch {
      setContactCheck({ status: "idle", otp: "", verifyPending: false, error: "" });
    }
  }

  function handlePhoneBlur() {
    const trimmed = phone.trim();
    if (trimmed.length < 10 || trimmed === lastCheckedPhoneRef.current) return;
    lastCheckedPhoneRef.current = trimmed;
    // Nomor bawaan akun yang sedang login = sudah terbukti milik user (sesi login) — tidak
    // perlu OTP. Server tetap memeriksa sendiri (checkoutAction), ini murni UX.
    // Bandingkan SETELAH normalisasi E.164 — "0812…" vs "+62812…" adalah nomor yang sama.
    if (defaults?.phone && normalizePhone(trimmed) === normalizePhone(defaults.phone)) return;
    void requestContactOtp(trimmed);
  }

  function handleVerifyContactOtp() {
    if (contactCheck.otp.trim().length !== 6) return;
    setContactCheck((c) => ({ ...c, verifyPending: true, error: "" }));
    void (async () => {
      try {
        const res  = await fetch("/api/akun/verify-otp", {
          method:  "POST",
          headers: { "Content-Type": "application/json" },
          body:    JSON.stringify({ phone: phone.trim(), code: contactCheck.otp.trim(), type: "checkout_verify", slug }),
        });
        const data = await res.json() as { valid?: boolean; name?: string | null; email?: string | null; address?: string | null; verifyToken?: string; error?: string };
        if (!res.ok || !data.valid) {
          setContactCheck((c) => ({ ...c, verifyPending: false, status: "failed", error: data.error ?? "Kode OTP tidak valid." }));
          return;
        }
        if (data.name)    setName(data.name);
        if (data.email)   setEmail(data.email);
        if (data.address) setAddress(data.address);
        setContactCheck((c) => ({ ...c, verifyPending: false, status: "verified", verifyToken: data.verifyToken, error: "" }));
      } catch {
        setContactCheck((c) => ({ ...c, verifyPending: false, status: "failed", error: "Gagal memverifikasi kode." }));
      }
    })();
  }

  // Voucher — preview murni (baca saja, tidak mengunci/menaikkan usedCount). Checkout sungguhan
  // selalu re-validasi dari nol di dalam transaction-nya sendiri (lihat cart/actions.ts).
  const [voucherInput,   setVoucherInput]   = useState("");
  const [voucherPreview, setVoucherPreview] = useState<VoucherPreview | null>(null);
  const [voucherPending, startVoucherTransition] = useTransition();

  // Step 2 — kota tujuan
  // provinceName/cityName (BUKAN cuma label gabungan) dibutuhkan untuk cocokkan diskon
  // gratis-ongkir per-produk — lihat freeShippingRatio() di atas.
  const [destCity, setDestCity] = useState<{ id: number; name: string; provinceName: string; cityName: string } | null>(null);
  const [address,      setAddress]      = useState("");
  // Alamat tersimpan (hanya pembeli login): pilihan default = alamat utama. `manual` = ketik alamat sekali pakai.
  const hasAddressBook = initialAddresses !== null;
  const [savedAddresses, setSavedAddresses] = useState<AddressDTO[]>(initialAddresses ?? []);
  const [selectedAddressId, setSelectedAddressId] = useState<string | null>(
    () => (initialAddresses ?? []).find((a) => a.isDefault)?.id ?? (initialAddresses ?? [])[0]?.id ?? null,
  );
  const [manualAddress, setManualAddress] = useState(false);
  const usingSavedAddress = hasAddressBook && !manualAddress && !!savedAddresses.find((a) => a.id === selectedAddressId);

  // Memilih alamat tersimpan mengisi tujuan + detail (server tetap menurunkan ulang dari addressId — ini hanya untuk tampilan/ongkir)
  useEffect(() => {
    if (!usingSavedAddress) return;
    const a = savedAddresses.find((x) => x.id === selectedAddressId);
    if (!a) return;
    setDestCity({ id: a.destination.id, name: a.destination.label, provinceName: a.destination.provinceName, cityName: a.destination.cityName });
    setAddress(a.detail);
  }, [usingSavedAddress, selectedAddressId, savedAddresses]);
  const [citySearch,   setCitySearch]   = useState("");
  const [cityResults,  setCityResults]  = useState<CityResult[]>([]);
  const [cityLoading,  setCityLoading]  = useState(false);
  const [cityOpen,     setCityOpen]     = useState(false);

  // Step 3 — opsi kurir per seller group
  const [groupStates, setGroupStates] = useState<Record<string, {
    options:  CourierOption[];
    selected: CourierOption | null;
    loading:  boolean;
    error:    string;
  }>>({});

  // Pilihan pengiriman per grup penjual — deliveryMethod hanya relevan kalau group.pickupEnabled
  // (kalau tidak, selalu "courier"); paymentMethod hanya relevan kalau group.codEnabled DAN
  // deliveryMethod==="courier" (ambil sendiri SELALU prabayar, tidak pernah COD).
  type GroupChoice = { deliveryMethod: "courier" | "pickup"; paymentMethod: "prepaid" | "cod" };
  const [groupChoices, setGroupChoices] = useState<Record<string, GroupChoice>>({});
  const getChoice = useCallback((key: string): GroupChoice =>
    groupChoices[key] ?? { deliveryMethod: "courier", paymentMethod: "prepaid" },
  [groupChoices]);
  const setChoice = useCallback((key: string, patch: Partial<GroupChoice>) => {
    setGroupChoices(prev => ({ ...prev, [key]: { ...getChoice(key), ...patch } }));
  }, [getChoice]);

  // Debounced city search
  useEffect(() => {
    if (citySearch.length < 2) { setCityResults([]); return; }
    const t = setTimeout(async () => {
      setCityLoading(true);
      try {
        const res  = await fetch(`/api/ongkir/cities?q=${encodeURIComponent(citySearch)}&limit=12`);
        const data = await res.json() as { cities: CityResult[] };
        setCityResults(data.cities ?? []);
      } catch { setCityResults([]); }
      finally  { setCityLoading(false); }
    }, 300);
    return () => clearTimeout(t);
  }, [citySearch]);

  // Fetch kurir saat masuk step 3 — dest butuh provinceName/cityName (bukan cuma id) untuk
  // hitung diskon gratis-ongkir per-produk.
  const fetchCouriers = useCallback(async (
    group: SellerGroup,
    dest: { id: number; provinceName: string; cityName: string },
  ) => {
    setGroupStates(prev => ({
      ...prev,
      [group.key]: { options: [], selected: null, loading: true, error: "" },
    }));
    try {
      const res  = await fetch(`/api/ongkir/cost?slug=${slug}`, {
        method:  "POST",
        headers: { "Content-Type": "application/json" },
        body:    JSON.stringify({
          origin:      group.originCityId,
          destination: dest.id,
          weight:      group.totalWeightGram,
          courier:     resolveCouriersForGroup(group.producerId, producerCouriers, addonCouriers).join(":"),
        }),
      });
      const data = await res.json() as { costs?: FlatCourierResult[]; error?: string };
      if (!res.ok || !data.costs) {
        setGroupStates(prev => ({
          ...prev,
          [group.key]: { options: [], selected: null, loading: false, error: data.error ?? "Gagal memuat kurir" },
        }));
        return;
      }
      const rawOptions = flattenCourierOptions(data.costs);
      const ratio       = freeShippingRatio(group, dest);
      const options: CourierOption[] = ratio > 0
        ? rawOptions.map(o => ({ ...o, rawCost: o.cost, cost: applyFreeShipping(o.cost, ratio).cost }))
        : rawOptions;
      setGroupStates(prev => ({
        ...prev,
        [group.key]: { options, selected: options[0] ?? null, loading: false, error: "" },
      }));
    } catch {
      setGroupStates(prev => ({
        ...prev,
        [group.key]: { options: [], selected: null, loading: false, error: "Gagal memuat kurir" },
      }));
    }
  }, [slug, addonCouriers, producerCouriers]);

  // Kalkulasi total
  const shippingTotal      = Object.values(groupStates).reduce((s, gs) => s + (gs.selected?.cost ?? 0), 0);
  const voucherDiscount    = voucherPreview?.valid ? (voucherPreview.totalDiscount ?? 0) : 0;
  const discountedSubtotal = Math.max(0, cart.subtotal - voucherDiscount);
  const grandTotal         = discountedSubtotal + shippingTotal;
  // Grup pickup dianggap "selesai" tanpa perlu pilihan kurir — tidak ada yang perlu dipilih.
  const allSelected        = sellerGroups.every(g =>
    getChoice(g.key).deliveryMethod === "pickup" || !!groupStates[g.key]?.selected,
  );
  // Destinasi kota hanya wajib kalau MINIMAL satu grup masih pakai kurir — kalau semua grup
  // pilih Ambil Sendiri, Step 2 tidak perlu tanya kota tujuan sama sekali.
  const anyCourierGroup     = sellerGroups.some(g => getChoice(g.key).deliveryMethod === "courier");

  // Beberapa paket (multi penjual/produsen): pembeli harus tahu PRODUK APA dikirim dari MANA. Judul paket = "<produk> dikirim dari
  // <kota - provinsi>" (label wilayah AMAN — tanpa kelurahan/kode pos). Satu paket saja: judul lama (nama penjual) tak berubah.
  const isMultiPackage = sellerGroups.length > 1;
  const packageProducts = (g: SellerGroup) => {
    const names = [...new Set(g.items.map((it) => it.name))];
    return names.length > 3 ? `${names.slice(0, 3).join(", ")} +${names.length - 3} produk lain` : names.join(", ");
  };
  const packageOrigin = (g: SellerGroup) => publicCityLabel(g.originCityName).replace(/,\s*/g, " - ");
  const packageTitle = (g: SellerGroup) => (isMultiPackage ? `${packageProducts(g)} dikirim dari ${packageOrigin(g)}` : g.sellerName);

  // ── Handlers ──────────────────────────────────────────────────────────────

  function doCheckout(shippingData?: CheckoutShippingData) {
    // Bug ditemukan 2026-08-09: kode voucher HANYA dikirim ke checkoutAction kalau
    // voucherPreview.valid===true — kalau customer ketik kode tapi lupa/gagal klik "Terapkan",
    // checkout SEBELUMNYA lanjut diam-diam tanpa voucher, tanpa peringatan apa pun (invoice
    // dibuat harga penuh, customer tidak sadar kodenya tidak pernah dipakai). Blokir di sini —
    // satu-satunya titik pemanggilan checkoutAction, dipanggil dari 2 handler step berbeda.
    const pendingVoucherCode = voucherInput.trim();
    if (pendingVoucherCode && !voucherPreview?.valid) {
      setError(`Kode voucher "${pendingVoucherCode}" belum diterapkan — klik "Terapkan" dulu, atau kosongkan kolom voucher jika tidak ingin memakainya.`);
      return;
    }
    startTransition(async () => {
      const res = await checkoutAction(
        slug,
        { phone, email, name, method: "transfer", notes, verifyToken: contactCheck.verifyToken },
        shippingData,
        voucherPreview?.valid ? voucherInput.trim() : undefined,
      );
      if (res.success) {
        // Muat penuh (bukan router.push) supaya pelacak halaman sebelumnya tidak ikut ke halaman tagihan
        window.location.assign(`/${slug}/invoice/${res.data.invoiceId}`);
      } else if (res.code === "address_not_found") {
        // Alamat tersimpan sudah dihapus (mis. di tab lain) → buang dari daftar & kosongkan pilihan, jangan buntu
        setSavedAddresses((list) => list.filter((a) => a.id !== selectedAddressId));
        setSelectedAddressId(null);
        setDestCity(null);
        setStep(2);
        setError(res.error);
      } else if (res.code === "otp_required") {
        // Server menuntut OTP (nomor cocok data existing) — balik ke Step 1 dan buka kolom OTP,
        // kirim kode baru supaya user tidak buntu tanpa tahu harus apa.
        setStep(1);
        setError("");
        lastCheckedPhoneRef.current = phone.trim();
        setContactCheck({ status: "found", otp: "", verifyPending: false, error: "" });
        void requestContactOtp(phone.trim(), { notice: res.error });
      } else {
        setError(res.error);
      }
    });
  }

  function handleApplyVoucher() {
    const code = voucherInput.trim();
    if (!code) { setVoucherPreview({ valid: false, error: "Masukkan kode voucher." }); return; }
    startVoucherTransition(async () => {
      const res = await previewVoucherAction(slug, code, {
        phone: phone.trim() || undefined,
        email: email.trim() || undefined,
      });
      setVoucherPreview(res.success ? res.data : { valid: false, error: res.error });
    });
  }

  function handleRemoveVoucher() {
    setVoucherPreview(null);
    setVoucherInput("");
  }

  function handleStep1Next() {
    if (!phone.trim())  { setError("Nomor HP wajib diisi."); return; }
    if (!name.trim())   { setError("Nama wajib diisi."); return; }
    // Kalau nomor HP cocok data yang sudah ada, OTP wajib diverifikasi dulu (status "found"
    // atau "failed" = belum/gagal verifikasi) — tombol "Lanjut" sudah disabled untuk kasus ini
    // juga, guard ini jaga-jaga kalau handler terpanggil lewat jalur lain.
    if (contactCheck.status === "checking") {
      setError("Mohon tunggu, sedang mengecek data Anda...");
      return;
    }
    if (contactCheck.status === "found" || contactCheck.status === "failed") {
      setError("Masukkan kode OTP yang dikirim ke WhatsApp atau email terdaftar Anda untuk lanjut.");
      return;
    }
    setError("");
    if (needsShipping) { setStep(2); return; }
    doCheckout();
  }

  function handleStep2Next() {
    if (anyCourierGroup && !destCity) { setError("Pilih kota tujuan pengiriman."); return; }
    if (anyCourierGroup && !address.trim()) { setError("Alamat detail wajib diisi."); return; }
    setError("");
    setStep(3);
    for (const group of sellerGroups) {
      if (getChoice(group.key).deliveryMethod === "courier" && destCity) {
        void fetchCouriers(group, destCity);
      }
    }
  }

  function handleStep3Submit() {
    setError("");
    const lines: CheckoutShippingLine[] = sellerGroups
      .map((g): CheckoutShippingLine | null => {
        const choice = getChoice(g.key);
        if (choice.deliveryMethod === "pickup") {
          return {
            sellerType:         g.sellerType,
            sellerId:           g.sellerId,
            producerId:         g.producerId,
            sellerName:         g.sellerName,
            deliveryMethod:     "pickup",
            paymentMethod:      "prepaid",
            pickupLocationName: g.pickupLocationName,
            pickupAddress:      g.pickupAddress,
            pickupMapsUrl:      g.pickupMapsUrl,
            cost:               0,
          };
        }
        const sel = groupStates[g.key]?.selected;
        if (!sel) return null;
        return {
          sellerType:    g.sellerType,
          sellerId:      g.sellerId,
          producerId:    g.producerId,
          sellerName:    g.sellerName,
          originCityId:  g.originCityId,
          originCityName: g.originCityName,
          courier:       sel.courier,
          service:       sel.service,
          serviceDesc:   sel.serviceDesc,
          etd:           sel.etd,
          weightGram:    g.totalWeightGram,
          cost:          sel.cost,
          freeShippingDiscount: sel.rawCost != null ? sel.rawCost - sel.cost : undefined,
          deliveryMethod: "courier",
          paymentMethod:  choice.paymentMethod,
        };
      })
      .filter((l): l is CheckoutShippingLine => l !== null);

    doCheckout(lines.length > 0 ? {
      cityId:   destCity?.id ?? 0,
      cityName: destCity?.name ?? "",
      address:  address.trim() || undefined,
      // Alamat tersimpan: server menurunkan tujuan/detail/penerima dari buku alamat pembeli (sesi) — nilai di atas hanya cadangan tampilan
      addressId: usingSavedAddress && anyCourierGroup ? (selectedAddressId ?? undefined) : undefined,
      lines,
    } : undefined);
  }

  // ── Shared styles ──────────────────────────────────────────────────────────

  const inputCls = "w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-ring";
  const labelCls = "block text-sm font-medium mb-1";

  // ── Render ─────────────────────────────────────────────────────────────────

  return (
    <>
    <div className="grid gap-6 lg:grid-cols-[1fr_360px] items-start">
      {/* ── Form kiri ── */}
      <div className="space-y-5 min-w-0">

        {/* Progress indicator — hanya jika ada shipping */}
        {needsShipping && (
          <div className="flex items-center gap-1 text-sm">
            {([1, 2, 3] as const).map((s) => (
              <div key={s} className="flex items-center gap-1">
                <div className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-semibold ${
                  step > s  ? "bg-green-500 text-white" :
                  step === s ? "bg-primary text-primary-foreground" :
                               "bg-muted text-muted-foreground"
                }`}>
                  {step > s ? "✓" : s}
                </div>
                <span className={`text-xs ${step === s ? "font-medium" : "text-muted-foreground"}`}>
                  {s === 1 ? "Pemesan" : s === 2 ? "Pengiriman" : "Konfirmasi"}
                </span>
                {s < 3 && <span className="text-muted-foreground mx-1">›</span>}
              </div>
            ))}
          </div>
        )}

        {error && (
          <p className="rounded-md bg-red-50 border border-red-200 px-4 py-2 text-sm text-destructive">
            {error}
          </p>
        )}

        {/* ── Step 1: info pemesan ── */}
        {step === 1 && (
          <div className="rounded-lg border border-border p-5 space-y-4">
            <p className="font-semibold text-sm">Informasi Pemesan</p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <PhoneInput
                label="Nomor HP"
                value={phone}
                onChange={handlePhoneChange}
                onBlur={handlePhoneBlur}
                required
                disabled={contactCheck.status === "found" || contactCheck.status === "verified" || contactCheck.verifyPending}
                hint={
                  contactCheck.status === "checking" ? "Mengecek data..."
                  : contactCheck.status === "verified" ? "✓ Data Anda otomatis terisi — klik Ganti untuk pakai nomor lain"
                  : undefined
                }
              />
              <div>
                <label className={labelCls}>
                  Email <span className="text-muted-foreground text-xs">(opsional)</span>
                </label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="nama@email.com"
                  className={inputCls}
                />
              </div>
            </div>

            {/* Kolom OTP — muncul HANYA kalau nomor HP cocok data yang sudah ada. WAJIB
                diverifikasi untuk lanjut (bukan opsional) — lihat docs/arsitektur-billing.md § 16. */}
            {(contactCheck.status === "found" || contactCheck.status === "failed") && (
              <div className="rounded-md border border-primary/30 bg-primary/5 p-3 space-y-2">
                <p className="text-xs text-foreground">
                  Nomor ini terdaftar di sistem kami. Masukkan kode OTP yang dikirim via WhatsApp
                  atau email terdaftar untuk mengisi otomatis data Anda.
                </p>
                <div className="flex gap-2">
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    value={contactCheck.otp}
                    onChange={(e) => setContactCheck((c) => ({ ...c, otp: e.target.value.replace(/\D/g, "") }))}
                    placeholder="Kode OTP 6 digit"
                    className={`${inputCls} tracking-widest`}
                  />
                  <button
                    type="button"
                    onClick={handleVerifyContactOtp}
                    disabled={contactCheck.otp.trim().length !== 6 || contactCheck.verifyPending}
                    className="shrink-0 rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground disabled:opacity-50"
                  >
                    {contactCheck.verifyPending ? "Memeriksa..." : "Verifikasi"}
                  </button>
                </div>
                {contactCheck.error && (
                  <p className="text-xs text-destructive">{contactCheck.error}</p>
                )}
                <button
                  type="button"
                  onClick={() => void requestContactOtp(phone.trim(), { notice: "Kode baru dikirim — cek WhatsApp atau email terdaftar Anda." })}
                  disabled={contactCheck.verifyPending}
                  className="text-xs text-primary underline disabled:opacity-50"
                >
                  Kirim ulang kode
                </button>
              </div>
            )}

            {contactCheck.status === "verified" && (
              <div className="flex items-center justify-between gap-2 rounded-md bg-green-50 border border-green-200 px-3 py-2 text-xs text-green-700">
                <span>✓ Nomor terverifikasi — data Anda terisi otomatis.</span>
                <button
                  type="button"
                  onClick={() => {
                    lastCheckedPhoneRef.current = "";
                    setContactCheck({ status: "idle", otp: "", verifyPending: false, error: "" });
                    setPhone("");
                    setName("");
                    setEmail("");
                    setAddress("");
                  }}
                  className="shrink-0 text-green-700 underline hover:text-green-900"
                >
                  Ganti nomor
                </button>
              </div>
            )}

            <div>
              <label className={labelCls}>Nama</label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Nama lengkap"
                className={inputCls}
              />
            </div>

            <div>
              <label className={labelCls}>
                Catatan <span className="text-muted-foreground text-xs">(opsional)</span>
              </label>
              <textarea
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                rows={2}
                placeholder="Pesan atau catatan untuk admin..."
                className={inputCls}
              />
            </div>
          </div>
        )}

        {/* ── Step 2: metode pengiriman per grup + kota tujuan (kondisional) ── */}
        {step === 2 && (
          <div className="space-y-4">
            {/* Pilihan Kirim via Kurir / Ambil Sendiri — hanya tampil kalau grup punya opsi
                Ambil Sendiri; kalau tidak, selalu kurir (perilaku lama, tidak berubah). */}
            {sellerGroups.some(g => g.pickupEnabled) && (
              <div className="rounded-lg border border-border p-5 space-y-3">
                <p className="font-semibold text-sm">Metode Pengiriman</p>
                {sellerGroups.map(group => {
                  if (!group.pickupEnabled) return null;
                  const choice = getChoice(group.key);
                  return (
                    <div key={group.key} className="space-y-1.5">
                      <p className="text-xs font-medium text-muted-foreground">{packageTitle(group)}</p>
                      <div className="grid grid-cols-2 gap-2">
                        <label className={`flex items-center gap-2 p-2.5 rounded-md border cursor-pointer text-sm ${
                          choice.deliveryMethod === "courier" ? "border-primary bg-primary/5" : "border-border hover:bg-muted/50"
                        }`}>
                          <input
                            type="radio"
                            name={`delivery-${group.key}`}
                            checked={choice.deliveryMethod === "courier"}
                            onChange={() => setChoice(group.key, { deliveryMethod: "courier" })}
                          />
                          Kirim via Kurir
                        </label>
                        <label className={`flex items-center gap-2 p-2.5 rounded-md border cursor-pointer text-sm ${
                          choice.deliveryMethod === "pickup" ? "border-primary bg-primary/5" : "border-border hover:bg-muted/50"
                        }`}>
                          <input
                            type="radio"
                            name={`delivery-${group.key}`}
                            checked={choice.deliveryMethod === "pickup"}
                            onChange={() => setChoice(group.key, { deliveryMethod: "pickup", paymentMethod: "prepaid" })}
                          />
                          Ambil Sendiri
                        </label>
                      </div>
                      {choice.deliveryMethod === "pickup" && (
                        <div className="rounded-md bg-muted/50 p-3 text-xs space-y-1">
                          <p className="font-medium text-foreground">{group.pickupLocationName}</p>
                          <p className="text-muted-foreground">{group.pickupAddress}</p>
                          {isSafeExternalUrl(group.pickupMapsUrl) && (
                            <a href={group.pickupMapsUrl!} target="_blank" rel="noopener noreferrer" className="text-primary underline">
                              Buka di Google Maps →
                            </a>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}

            {/* Kota tujuan + alamat — hanya wajib kalau minimal satu grup masih pakai kurir */}
            {anyCourierGroup && (
          <div className="rounded-lg border border-border p-5 space-y-4">
            <p className="font-semibold text-sm">Alamat Pengiriman</p>

            {hasAddressBook && (
              <AddressPicker
                slug={slug}
                addresses={savedAddresses}
                selectedId={selectedAddressId}
                manual={manualAddress}
                prefill={{ name, phone }}
                onChange={(list, id) => { setSavedAddresses(list); setSelectedAddressId(id); setManualAddress(false); }}
                onManual={(m) => { setManualAddress(m); if (m) { setDestCity(null); setAddress(""); setCitySearch(""); } }}
              />
            )}

            {(!hasAddressBook || manualAddress) && (
              <>
            <div>
              <label className={labelCls}>Kelurahan / Desa Tujuan</label>
              {destCity ? (
                <div className="flex items-center justify-between gap-2 px-3 py-2 border border-border rounded-md bg-muted/50 text-sm">
                  <span>{destCity.name}</span>
                  <button
                    type="button"
                    onClick={() => { setDestCity(null); setCitySearch(""); }}
                    className="text-xs text-muted-foreground hover:text-foreground"
                  >
                    Ganti
                  </button>
                </div>
              ) : (
                <div>
                  <p className="mb-1 text-xs text-muted-foreground">
                    Semakin spesifik (nama kelurahan/desa), semakin akurat estimasi ongkos kirim.
                  </p>
                  <div className="relative">
                    <input
                      type="text"
                      value={citySearch}
                      onChange={(e) => { setCitySearch(e.target.value); setCityOpen(true); }}
                      onFocus={() => setCityOpen(true)}
                      onBlur={() => setTimeout(() => setCityOpen(false), 150)}
                      placeholder="Ketik nama kelurahan, kecamatan, atau kota..."
                      className={inputCls}
                      autoComplete="off"
                    />
                    {cityOpen && citySearch.length >= 2 && (
                      <div className="absolute z-20 w-full mt-1 bg-background border border-border rounded-md shadow-lg max-h-52 overflow-y-auto">
                        {cityLoading && (
                          <p className="px-3 py-2 text-sm text-muted-foreground">Mencari...</p>
                        )}
                        {!cityLoading && cityResults.length === 0 && (
                          <p className="px-3 py-2 text-sm text-muted-foreground">Tidak ada hasil untuk "{citySearch}"</p>
                        )}
                        {cityResults.map(city => (
                          <button
                            key={city.id}
                            type="button"
                            onMouseDown={(e) => e.preventDefault()}
                            onClick={() => {
                              setDestCity({ id: city.id, name: city.label, provinceName: city.provinceName, cityName: city.cityName });
                              setCitySearch("");
                              setCityOpen(false);
                            }}
                            className="w-full text-left px-3 py-2 text-sm hover:bg-muted transition-colors"
                          >
                            <span>{city.label}</span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>

            <div>
              <label className={labelCls}>Alamat Detail</label>
              <textarea
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                rows={3}
                placeholder="Jl. ..., No. ..., RT/RW, Kelurahan, Kecamatan"
                className={inputCls}
              />
            </div>
              </>
            )}

            <div className="rounded-md bg-muted/50 px-3 py-2 text-xs text-muted-foreground space-y-1.5">
              <p className="font-medium text-foreground">Paket dikirim dari:</p>
              {sellerGroups.filter(g => getChoice(g.key).deliveryMethod === "courier").map(g => {
                // Mode "all" tampil selalu (tidak perlu tahu tujuan). Mode "regions" baru tahu
                // begitu destCity dipilih & cocok. Lihat docs/arsitektur-addon-ongkir.md.
                const hasAllFree = g.items.some(it => it.freeShippingMode === "all");
                const regionsMatch = !hasAllFree && destCity
                  ? g.items.find(it => it.freeShippingMode === "regions" && isFreeShippingMatch(it, destCity))
                  : undefined;
                return (
                  <div key={g.key} className="space-y-1">
                    <p>
                      • {isMultiPackage ? `${packageProducts(g)} — dari ${packageOrigin(g)}` : `${g.sellerName} — ${g.originCityName}`} · {(g.totalWeightGram / 1000).toFixed(g.totalWeightGram >= 1000 ? 1 : 0)}
                      {g.totalWeightGram >= 1000 ? " kg" : ` g`}{isMultiPackage ? "" : ` · ${g.items.length} produk`}
                    </p>
                    {(hasAllFree || regionsMatch) && (
                      <div className="inline-flex items-center gap-1 rounded-full bg-primary px-2.5 py-1 text-[10px] font-semibold text-primary-foreground">
                        <Truck className="h-3 w-3 shrink-0" />
                        {hasAllFree ? "Gratis Ongkir Seluruh Indonesia" : `Gratis Ongkir ke ${destCity!.cityName || destCity!.provinceName}`}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
            )}
          </div>
        )}

        {/* ── Step 3: konfirmasi pengiriman — kurir (+ metode bayar) atau ringkasan ambil sendiri ── */}
        {step === 3 && (
          <div className="space-y-4">
            {sellerGroups.map(group => {
              const choice = getChoice(group.key);

              if (choice.deliveryMethod === "pickup") {
                return (
                  <div key={group.key} className="rounded-lg border border-border p-5 space-y-2">
                    <p className="font-semibold text-sm">Ambil Sendiri — {isMultiPackage ? packageTitle(group) : group.sellerName}</p>
                    <div className="rounded-md bg-muted/50 p-3 text-sm space-y-1">
                      <p className="font-medium">{group.pickupLocationName}</p>
                      <p className="text-xs text-muted-foreground">{group.pickupAddress}</p>
                      {isSafeExternalUrl(group.pickupMapsUrl) && (
                        <a href={group.pickupMapsUrl!} target="_blank" rel="noopener noreferrer" className="text-xs text-primary underline">
                          Buka di Google Maps →
                        </a>
                      )}
                    </div>
                    <p className="text-xs text-muted-foreground">Gratis — tidak ada ongkos kirim.</p>
                  </div>
                );
              }

              const gs = groupStates[group.key];
              return (
                <div key={group.key} className="rounded-lg border border-border p-5 space-y-3">
                  <div>
                    <p className="font-semibold text-sm">{isMultiPackage ? packageTitle(group) : `Pengiriman dari ${group.sellerName}`}</p>
                    <p className="text-xs text-muted-foreground">
                      {isMultiPackage ? packageOrigin(group) : group.originCityName} → {destCity?.name} · {group.totalWeightGram}g
                    </p>
                  </div>

                  {!gs || gs.loading ? (
                    <p className="text-sm text-muted-foreground animate-pulse">Memuat opsi pengiriman…</p>
                  ) : gs.error ? (
                    <p className="text-sm text-destructive">{gs.error}</p>
                  ) : gs.options.length === 0 ? (
                    <p className="text-sm text-muted-foreground">Tidak ada layanan tersedia untuk rute ini.</p>
                  ) : (
                    <div className="space-y-2">
                      {gs.options.map((opt, i) => {
                        const isSelected =
                          gs.selected?.courier === opt.courier &&
                          gs.selected?.service === opt.service;
                        return (
                          <label
                            key={i}
                            className={`flex items-start gap-3 p-3 rounded-md border cursor-pointer transition-colors ${
                              isSelected
                                ? "border-primary bg-primary/5"
                                : "border-border hover:bg-muted/50"
                            }`}
                          >
                            <input
                              type="radio"
                              name={`courier-${group.key}`}
                              checked={isSelected}
                              onChange={() =>
                                setGroupStates(prev => ({
                                  ...prev,
                                  [group.key]: { ...prev[group.key]!, selected: opt },
                                }))
                              }
                              className="mt-0.5 shrink-0"
                            />
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-sm font-medium uppercase">
                                  {opt.courier} {opt.service}
                                </span>
                                <span className="text-right shrink-0">
                                  {opt.rawCost != null && opt.rawCost > opt.cost && (
                                    <span className="block text-xs text-muted-foreground line-through tabular-nums">
                                      {formatRp(opt.rawCost)}
                                    </span>
                                  )}
                                  <span className="text-sm font-semibold tabular-nums">
                                    {opt.cost === 0 && opt.rawCost != null ? "GRATIS" : formatRp(opt.cost)}
                                  </span>
                                </span>
                              </div>
                              <p className="text-xs text-muted-foreground">
                                {opt.serviceDesc} · Estimasi {opt.etd}
                                {opt.rawCost != null && opt.rawCost > opt.cost && (
                                  <span className="text-green-600 font-medium"> · Hemat {formatRp(opt.rawCost - opt.cost)} (gratis ongkir)</span>
                                )}
                              </p>
                            </div>
                          </label>
                        );
                      })}
                    </div>
                  )}

                  {/* Metode bayar untuk paket ini — hanya kalau penjual aktifkan COD */}
                  {group.codEnabled && (
                    <div className="pt-2 border-t border-border space-y-2">
                      <p className="text-xs font-medium">Metode Bayar untuk Paket Ini</p>
                      <div className="grid grid-cols-2 gap-2">
                        <label className={`flex items-center gap-2 p-2.5 rounded-md border cursor-pointer text-sm ${
                          choice.paymentMethod === "prepaid" ? "border-primary bg-primary/5" : "border-border hover:bg-muted/50"
                        }`}>
                          <input
                            type="radio"
                            name={`payment-${group.key}`}
                            checked={choice.paymentMethod === "prepaid"}
                            onChange={() => setChoice(group.key, { paymentMethod: "prepaid" })}
                          />
                          Transfer/QRIS (nanti)
                        </label>
                        <label className={`flex items-center gap-2 p-2.5 rounded-md border cursor-pointer text-sm ${
                          choice.paymentMethod === "cod" ? "border-primary bg-primary/5" : "border-border hover:bg-muted/50"
                        }`}>
                          <input
                            type="radio"
                            name={`payment-${group.key}`}
                            checked={choice.paymentMethod === "cod"}
                            onChange={() => setChoice(group.key, { paymentMethod: "cod" })}
                          />
                          Bayar di Tempat (COD)
                        </label>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {step === 1 && (
          <p className="text-xs text-muted-foreground">
            Metode pembayaran (transfer / QRIS) dipilih setelah invoice dibuat.
          </p>
        )}

        {/* ── Kode Voucher + Tombol navigasi — sticky di bawah layar saat mobile (konsisten
             dengan shell mobile event/donasi/produk), kembali ke alur normal di desktop.
             `mt-0` sama alasannya dengan spacer di atas (cuma relevan saat fixed di mobile —
             saat md:static di desktop, md:space-y-5 di bawah tetap mengatur gap seperti biasa). ── */}
        <div className="fixed inset-x-0 bottom-0 z-40 mt-0 max-h-[85vh] overflow-y-auto space-y-3 border-t border-border bg-background p-4 pb-[max(1rem,env(safe-area-inset-bottom))] shadow-[0_-4px_20px_rgba(0,0,0,0.08)] md:static md:inset-auto md:z-auto md:mt-5 md:max-h-none md:overflow-visible md:space-y-5 md:border-0 md:bg-transparent md:p-0 md:pb-0 md:shadow-none">
          <div className="rounded-lg border border-border p-4">
            <p className="text-sm font-medium mb-2">Punya Kode Voucher?</p>
            {voucherPreview?.valid ? (
              <div className="flex items-center justify-between gap-2 rounded-md border border-green-200 bg-green-50 px-3 py-2 text-xs">
                <span className="text-green-700 truncate">
                  Voucher <strong>{voucherInput.trim().toUpperCase()}</strong> — {voucherPreview.voucherName}
                </span>
                <button
                  type="button"
                  onClick={handleRemoveVoucher}
                  className="text-green-700 hover:underline shrink-0"
                >
                  Hapus
                </button>
              </div>
            ) : (
              <div className="space-y-1">
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={voucherInput}
                    onChange={(e) => { setVoucherInput(e.target.value.toUpperCase()); setVoucherPreview(null); }}
                    placeholder="Kode voucher"
                    className={`${inputCls} text-sm`}
                  />
                  <button
                    type="button"
                    onClick={handleApplyVoucher}
                    disabled={voucherPending || !voucherInput.trim()}
                    className="shrink-0 rounded-md border border-border px-3 py-2 text-xs font-medium hover:bg-muted disabled:opacity-50 transition-colors"
                  >
                    {voucherPending ? "…" : "Terapkan"}
                  </button>
                </div>
                {voucherPreview && !voucherPreview.valid && (
                  <p className="text-xs text-destructive">{voucherPreview.error}</p>
                )}
              </div>
            )}
          </div>

          <div className="flex gap-3">
            {step > 1 && (
              <button
                type="button"
                onClick={() => { setError(""); setStep(prev => (prev - 1) as 1 | 2 | 3); }}
                className="shrink-0 rounded-md border border-border px-4 py-2.5 text-sm hover:bg-muted transition-colors"
              >
                ← Kembali
              </button>
            )}

            {step === 1 && (
              <button
                type="button"
                onClick={handleStep1Next}
                disabled={pending || contactCheck.status === "checking" || contactCheck.status === "found" || contactCheck.status === "failed"}
                className="flex-1 rounded-md bg-primary px-4 py-2.5 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-60 transition-colors"
              >
                {pending
                  ? "Memproses…"
                  : needsShipping
                    ? "Lanjut — Atur Pengiriman →"
                    : submitLabel(discountedSubtotal, hasTicket)}
              </button>
            )}

            {step === 2 && (
              <button
                type="button"
                onClick={handleStep2Next}
                className="flex-1 rounded-md bg-primary px-4 py-2.5 text-sm font-medium text-primary-foreground hover:bg-primary/90 transition-colors"
              >
                Lanjut — Konfirmasi Pengiriman →
              </button>
            )}

            {step === 3 && (
              <button
                type="button"
                onClick={handleStep3Submit}
                disabled={pending || !allSelected}
                className="flex-1 rounded-md bg-primary px-4 py-2.5 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-60 transition-colors"
              >
                {pending ? "Memproses…" : submitLabel(grandTotal, hasTicket)}
              </button>
            )}
          </div>
        </div>
      </div>

      {/* ── Ringkasan kanan ── */}
      <div className="rounded-lg border border-border p-5 space-y-3 sticky top-4 min-w-0">
        <p className="font-semibold text-sm">Ringkasan Pesanan</p>
        <div className="divide-y divide-border">
          {cart.items.map((item) => {
            const lineTotal    = item.unitPrice * item.quantity;
            const itemDiscount = voucherPreview?.valid ? (voucherPreview.perItemDiscount?.[item.id] ?? 0) : 0;
            return (
              <div key={item.id} className="flex justify-between py-2 text-sm gap-2">
                <span className="text-muted-foreground truncate">{item.name} × {item.quantity}</span>
                {itemDiscount > 0 ? (
                  <span className="text-right shrink-0">
                    <span className="block text-xs text-muted-foreground line-through">{formatRp(lineTotal)}</span>
                    <span className="tabular-nums text-green-600 font-medium">{formatRp(lineTotal - itemDiscount)}</span>
                  </span>
                ) : (
                  <span className="tabular-nums shrink-0">{formatRp(lineTotal)}</span>
                )}
              </div>
            );
          })}
        </div>

        <div className="flex justify-between text-sm">
          <span className="text-muted-foreground">Subtotal</span>
          <span className="tabular-nums">{formatRp(cart.subtotal)}</span>
        </div>

        {voucherPreview?.valid && (
          <div className="flex justify-between text-sm text-green-600">
            <span>Diskon Voucher</span>
            <span className="tabular-nums">− {formatRp(voucherDiscount)}</span>
          </div>
        )}

        {step === 3 && sellerGroups.map(g => {
          const choice = getChoice(g.key);
          if (choice.deliveryMethod === "pickup") {
            return (
              <div key={g.key} className="flex justify-between text-sm">
                <span className="text-muted-foreground truncate">Ambil Sendiri — {isMultiPackage ? packageProducts(g) : g.sellerName}</span>
                <span className="tabular-nums shrink-0">Gratis</span>
              </div>
            );
          }
          const sel = groupStates[g.key]?.selected;
          return (
            <div key={g.key} className="flex justify-between text-sm">
              <span className="text-muted-foreground truncate">
                Ongkir {isMultiPackage ? `${packageProducts(g)} (dari ${packageOrigin(g)})` : g.sellerName}{choice.paymentMethod === "cod" ? " (COD)" : ""}
              </span>
              <span className="tabular-nums shrink-0">{sel ? formatRp(sel.cost) : "—"}</span>
            </div>
          );
        })}

        <div className="flex justify-between font-semibold border-t border-border pt-3">
          <span>Total</span>
          <span className="tabular-nums">{formatRp(step === 3 ? grandTotal : discountedSubtotal)}</span>
        </div>
      </div>
    </div>

    {/* Spacer — WAJIB di sini, SETELAH grid ditutup (bukan di dalam kolom kiri) — di mobile,
        grid stack jadi 1 kolom dan kolom kanan "Ringkasan Pesanan" masih render SETELAH kolom
        kiri (termasuk bar sticky yang isinya). Kalau spacer ditaruh di dalam kolom kiri, ia
        nyangkut di ATAS Ringkasan Pesanan alih-alih di paling bawah tempat bar sticky
        sungguhan berada (bug yang sama dengan yang ditemukan di /keranjang — lihat lesson
        CLAUDE.md). Bar sticky sendiri (fixed di mobile) tidak perlu dipindah — position:fixed
        selalu render di viewport bottom terlepas dari posisi DOM-nya. */}
    <div className="h-48 md:hidden mt-0" />
    </>
  );
}
