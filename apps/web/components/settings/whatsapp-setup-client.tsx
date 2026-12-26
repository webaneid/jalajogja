"use client";

import * as React from "react";
import { toast } from "sonner";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import {
  connectWhatsAppAction,
  confirmWaConnectionAction,
  deactivateWhatsAppAction,
  disconnectWhatsAppAction,
  saveWaNotificationSettingsAction,
  saveWaTemplateAction,
  resetWaTemplateAction,
} from "@/app/(dashboard)/app/[tenant]/settings/actions";
import type { WaNotifKey } from "@/lib/whatsapp";
import { WA_TEMPLATE_DEFAULTS } from "@/lib/wa-templates";

// ── Tipe ──────────────────────────────────────────────────────────────────────

type WaConfig = {
  device_id:    string;
  phone_number: string | null;
  verified:     boolean;
  notifications: Partial<Record<WaNotifKey, boolean>>;
} | null;

type Props = {
  slug:      string;
  config:    WaConfig;
  templates: Record<string, string>;   // override kustom per event, key = WaNotifKey
};

// ── Daftar toggle notifikasi ─────────────────────────────────────────────────

const NOTIF_GROUPS: Array<{
  label: string;
  items: Array<{ key: WaNotifKey; label: string; desc: string }>;
}> = [
  {
    label: "Pembayaran",
    items: [
      { key: "invoice_created",    label: "Invoice baru dibuat",     desc: "Kirim ke customer saat invoice baru dibuat (checkout keranjang atau invoice manual admin), berisi link ke halaman pembayaran." },
      { key: "payment_submitted",  label: "Bukti bayar diterima",   desc: "Kirim ke customer saat bukti pembayaran berhasil diupload." },
      { key: "payment_confirmed",  label: "Pembayaran dikonfirmasi", desc: "Kirim ke customer saat admin mengkonfirmasi pembayaran." },
      { key: "payment_rejected",   label: "Pembayaran ditolak",      desc: "Kirim ke customer saat bukti pembayaran ditolak admin." },
      { key: "invoice_reminder",   label: "Pengingat jatuh tempo",   desc: "Kirim ke customer H-1 sebelum invoice jatuh tempo." },
    ],
  },
  {
    label: "Toko & Pengiriman",
    items: [
      { key: "order_processing",     label: "Pesanan diproses",  desc: "Kirim saat admin mulai memproses pesanan." },
      { key: "order_shipped",        label: "Pesanan dikirim",   desc: "Kirim ke customer saat pesanan dikirim + nomor resi." },
      { key: "order_delivered",      label: "Pesanan selesai",   desc: "Kirim saat pesanan diterima customer." },
      { key: "product_stock_out",    label: "Stok produk habis", desc: "Kirim ke pemesan kalau stok produk di pesanan pending-nya ternyata sudah habis — minta konfirmasi sebelum bayar." },
      { key: "order_auto_cancelled", label: "Pesanan dibatalkan otomatis", desc: "Kirim saat pesanan dibatalkan otomatis karena lewat jatuh tempo tanpa pembayaran (perlu diaktifkan di /toko/pengaturan)." },
    ],
  },
  {
    label: "Event",
    items: [
      { key: "event_registered",        label: "Pendaftaran event",     desc: "Konfirmasi pendaftaran event berhasil." },
      { key: "event_reminder",          label: "Pengingat event H-1",   desc: "Pengingat ke peserta sehari sebelum event." },
      { key: "event_certificate_ready", label: "Sertifikat siap",       desc: "Notifikasi saat sertifikat kehadiran siap diunduh." },
    ],
  },
  {
    label: "Donasi",
    items: [
      { key: "donation_received", label: "Donasi diterima", desc: "Ucapan terima kasih saat donasi berhasil disubmit." },
    ],
  },
  {
    label: "Anggota & Pengurus",
    items: [
      { key: "member_welcome", label: "Sambutan anggota baru", desc: "Kirim saat anggota selesai melengkapi data tetapi keanggotaannya belum aktif. Bila sudah aktif, yang terkirim \"Keanggotaan Aktif\"." },
      { key: "membership_activated", label: "Keanggotaan aktif", desc: "Kirim ke anggota saat keanggotaannya di organisasi ini aktif (dengan nomor anggota). Bila WA tidak terkirim, dikirim lewat email." },
      { key: "profile_incomplete_reminder", label: "Pengingat lengkapi profil", desc: "Kirim sekali, 2 minggu setelah bergabung, jika riwayat pendidikan kosong atau usaha/pesantren/profesional kosong semua." },
      { key: "officer_invite", label: "Undangan pengurus",     desc: "Kirim link aktivasi ke calon pengurus saat diundang." },
    ],
  },
  {
    label: "Surat",
    items: [
      { key: "letter_disposition", label: "Disposisi / kirim surat", desc: "Teks WA saat surat didisposisikan atau dikirim (kanal dipilih saat mengirim)." },
      { key: "letter_sign_request", label: "Permintaan tanda tangan", desc: "Kirim link TTD ke officer saat ada slot TTD baru." },
    ],
  },
  {
    label: "Verifikasi (OTP)",
    items: [
      { key: "otp_register",        label: "OTP Daftar Akun",     desc: "Kirim kode OTP 6 digit ke nomor HP saat pengguna mendaftar akun baru." },
      { key: "otp_reset_password",  label: "OTP Reset Password",  desc: "Kirim kode OTP saat pengguna minta reset password via WhatsApp." },
      { key: "otp_login",           label: "OTP Login via WA",    desc: "Izinkan pengguna masuk menggunakan kode OTP WhatsApp (tanpa password)." },
      { key: "otp_checkout_verify", label: "OTP Verifikasi Checkout", desc: "Kirim kode OTP saat nomor HP di checkout cocok dengan data yang sudah ada, untuk auto-isi nama/email/alamat." },
    ],
  },
  {
    label: "Cicilan",
    items: [
      { key: "installment_converted",         label: "Invoice diubah jadi cicilan",    desc: "Kirim rincian cicilan (durasi, nominal per-termin, sisa tagihan) saat invoice dikonversi." },
      { key: "installment_payment_submitted", label: "Bukti bayar termin diterima",    desc: "Tambahan di samping notifikasi bukti bayar biasa, khusus untuk invoice cicilan." },
      { key: "installment_payment_confirmed", label: "Pembayaran termin dikonfirmasi", desc: "Tambahan di samping notifikasi pembayaran dikonfirmasi, hanya jika masih ada termin tersisa." },
      { key: "installment_reminder",          label: "Pengingat termin H-1",           desc: "Kirim sehari sebelum sebuah termin jatuh tempo." },
      { key: "installment_due_today",         label: "Pengingat termin hari ini",      desc: "Kirim di hari jatuh tempo sebuah termin." },
    ],
  },
];

// ── Row: toggle + editor teks kustom ─────────────────────────────────────────

function extractPlaceholders(tpl: string): string[] {
  const found = tpl.match(/\{\{(\w+)\}\}/g) ?? [];
  return Array.from(new Set(found.map((m) => m.slice(2, -2))));
}

function NotifItemRow({
  slug, item, checked, onToggle, disabled,
  customText, onSaved,
}: {
  slug:       string;
  item:       { key: WaNotifKey; label: string; desc: string };
  checked:    boolean;
  onToggle:   (v: boolean) => void;
  disabled?:  boolean;
  customText: string | undefined;
  onSaved:    (key: WaNotifKey, text: string | undefined) => void;
}) {
  const [expanded, setExpanded] = React.useState(false);
  const defaultTpl              = WA_TEMPLATE_DEFAULTS[item.key] ?? "";
  const [draft, setDraft]       = React.useState(customText ?? defaultTpl);
  const [saving, setSaving]     = React.useState(false);
  const isCustom                = customText !== undefined;
  const placeholders             = extractPlaceholders(defaultTpl);

  React.useEffect(() => {
    setDraft(customText ?? defaultTpl);
  }, [customText, defaultTpl]);

  async function handleSave() {
    setSaving(true);
    try {
      const result = await saveWaTemplateAction(slug, item.key, draft);
      if (result.error) { toast.error(result.error); return; }
      toast.success("Teks notifikasi disimpan.");
      onSaved(item.key, draft.trim());
    } finally { setSaving(false); }
  }

  async function handleReset() {
    setSaving(true);
    try {
      const result = await resetWaTemplateAction(slug, item.key);
      if (result.error) { toast.error(result.error); return; }
      toast.success("Teks dikembalikan ke default.");
      setDraft(defaultTpl);
      onSaved(item.key, undefined);
    } finally { setSaving(false); }
  }

  return (
    <div className="rounded-lg border transition-colors hover:bg-accent/20">
      <div className="flex items-start justify-between gap-4 p-3.5">
        <label className="flex flex-1 cursor-pointer items-start gap-3 select-none">
          <div className="min-w-0 flex-1 space-y-0.5">
            <p className="text-sm font-medium text-foreground">
              {item.label}
              {isCustom && (
                <span className="ml-2 rounded-full bg-amber-100 px-1.5 py-0.5 text-[10px] font-medium text-amber-700">
                  kustom
                </span>
              )}
            </p>
            <p className="text-xs text-muted-foreground">{item.desc}</p>
          </div>
        </label>
        <div className="flex shrink-0 items-center gap-3">
          <button
            type="button"
            onClick={() => setExpanded((e) => !e)}
            className="text-xs text-primary underline-offset-2 hover:underline"
          >
            {expanded ? "Tutup" : "Edit Teks"}
          </button>
          <button
            type="button"
            role="switch"
            aria-checked={checked}
            disabled={disabled}
            onClick={() => onToggle(!checked)}
            className={`relative h-5 w-9 shrink-0 rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50 ${
              checked ? "bg-primary" : "bg-input"
            }`}
          >
            <span className={`block h-4 w-4 rounded-full bg-white shadow-sm transition-transform ${checked ? "translate-x-4" : "translate-x-0.5"}`} />
          </button>
        </div>
      </div>

      {expanded && (
        <div className="space-y-2 border-t bg-muted/20 p-3.5">
          <textarea
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            rows={5}
            className="w-full rounded-md border bg-background p-2.5 text-xs font-mono focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          />
          {placeholders.length > 0 && (
            <p className="text-[11px] text-muted-foreground">
              Variabel tersedia: {placeholders.map((p) => (
                <code key={p} className="mx-0.5 rounded bg-muted px-1 py-0.5">{`{{${p}}}`}</code>
              ))}
            </p>
          )}
          <div className="flex gap-2">
            <Button size="sm" onClick={handleSave} disabled={saving || !draft.trim()}>
              {saving ? "Menyimpan..." : "Simpan Teks"}
            </Button>
            {isCustom && (
              <Button size="sm" variant="outline" onClick={handleReset} disabled={saving}>
                Reset ke Default
              </Button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

// ── Modal QR ──────────────────────────────────────────────────────────────────

function QrModal({
  slug,
  onConnected,
  onClose,
}: {
  slug: string;
  onConnected: (phone: string | null) => void;
  onClose: () => void;
}) {
  const [qrUrl, setQrUrl]           = React.useState<string | null>(null);
  const [qrError, setQrError]       = React.useState<string | null>(null);
  const [qrLoading, setQrLoading]   = React.useState(true);
  const [countdown, setCountdown]   = React.useState(30);
  const [connected, setConnected]   = React.useState(false);
  const pollRef                     = React.useRef<ReturnType<typeof setInterval> | null>(null);
  const countdownRef                = React.useRef<ReturnType<typeof setInterval> | null>(null);

  const fetchQr = React.useCallback(async () => {
    setQrLoading(true);
    setQrError(null);
    try {
      const res = await fetch(`/api/wa/qr?slug=${encodeURIComponent(slug)}`, { cache: "no-store" });
      const data = await res.json() as { qrDataUrl?: string; qrDuration?: number; error?: string };
      if (!res.ok || data.error) {
        setQrError(data.error ?? "Gagal memuat QR code.");
      } else {
        setQrUrl(data.qrDataUrl ?? null);
        setCountdown(data.qrDuration ?? 30);
      }
    } catch {
      setQrError("Tidak dapat terhubung ke server.");
    } finally {
      setQrLoading(false);
    }
  }, [slug]);

  // Poll status koneksi setiap 3 detik
  React.useEffect(() => {
    pollRef.current = setInterval(async () => {
      try {
        const res  = await fetch(`/api/wa/status?slug=${encodeURIComponent(slug)}`, { cache: "no-store" });
        const data = await res.json() as { isLoggedIn?: boolean; phoneNumber?: string | null };
        if (data.isLoggedIn) {
          clearInterval(pollRef.current!);
          clearInterval(countdownRef.current!);
          setConnected(true);
          onConnected(data.phoneNumber ?? null);
        }
      } catch {
        // Abaikan error polling
      }
    }, 3000);

    return () => { if (pollRef.current) clearInterval(pollRef.current); };
  }, [slug, onConnected]);

  // Countdown QR validity
  React.useEffect(() => {
    countdownRef.current = setInterval(() => {
      setCountdown((prev) => {
        if (prev <= 1) {
          // Refresh QR saat expired
          void fetchQr();
          return 30;
        }
        return prev - 1;
      });
    }, 1000);
    return () => { if (countdownRef.current) clearInterval(countdownRef.current); };
  }, [fetchQr]);

  // Load QR pertama kali
  React.useEffect(() => { void fetchQr(); }, [fetchQr]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60" onClick={onClose}>
      <div className="relative w-full max-w-sm rounded-xl bg-background p-6 shadow-xl" onClick={(e) => e.stopPropagation()}>
        <button onClick={onClose} className="absolute right-4 top-4 text-muted-foreground hover:text-foreground">✕</button>

        {connected ? (
          <div className="flex flex-col items-center gap-4 py-4 text-center">
            <div className="flex h-16 w-16 items-center justify-center rounded-full bg-green-100 text-3xl">✅</div>
            <div>
              <p className="font-semibold text-green-700">WhatsApp Terhubung!</p>
              <p className="mt-1 text-sm text-muted-foreground">Halaman akan diperbarui.</p>
            </div>
          </div>
        ) : (
          <>
            <h3 className="mb-1 text-base font-semibold">Scan QR WhatsApp</h3>
            <p className="mb-4 text-sm text-muted-foreground">
              Buka WhatsApp di HP → Perangkat Tertaut → Tautkan Perangkat, lalu scan QR ini.
            </p>

            <div className="flex min-h-[260px] items-center justify-center rounded-lg border bg-muted/30">
              {qrLoading && <p className="text-sm text-muted-foreground">Memuat QR code...</p>}
              {qrError   && (
                <div className="text-center">
                  <p className="text-sm text-destructive">{qrError}</p>
                  <Button size="sm" variant="outline" className="mt-3" onClick={fetchQr}>Coba Lagi</Button>
                </div>
              )}
              {!qrLoading && !qrError && qrUrl && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={qrUrl} alt="QR Code WhatsApp" className="h-56 w-56 object-contain" />
              )}
            </div>

            <div className="mt-3 flex items-center justify-between text-xs text-muted-foreground">
              <span>Berlaku: <strong>{countdown}s</strong></span>
              <button onClick={fetchQr} className="text-primary underline-offset-2 hover:underline">Refresh QR</button>
            </div>

            <p className="mt-3 text-center text-xs text-muted-foreground">
              Menunggu scan... (auto-deteksi)
            </p>
          </>
        )}
      </div>
    </div>
  );
}

// ── Komponen utama ────────────────────────────────────────────────────────────

export function WhatsAppSetupClient({ slug, config, templates }: Props) {
  const router                  = useRouter();
  const [pending, setPending]   = React.useState(false);
  const [showQr, setShowQr]     = React.useState(false);
  const [notifs, setNotifs]     = React.useState<Partial<Record<WaNotifKey, boolean>>>(
    config?.notifications ?? {},
  );
  const [savingNotifs, setSavingNotifs] = React.useState(false);
  const [templateOverrides, setTemplateOverrides] = React.useState<Record<string, string>>(templates);

  const isConfigured = !!config;
  const isVerified   = config?.verified === true;
  const phoneNumber  = config?.phone_number ?? null;

  // ── Aktifkan (buat device di GOWA, simpan config, TIDAK tampilkan QR) ────────

  async function handleActivate() {
    setPending(true);
    try {
      const result = await connectWhatsAppAction(slug);
      if (!result.success) { toast.error(result.error); return; }
      toast.success("WhatsApp Gateway diaktifkan. Klik 'Scan QR' untuk menghubungkan nomor.");
      router.refresh();
    } finally { setPending(false); }
  }

  // ── Setelah QR di-scan ─────────────────────────────────────────────────────

  async function handleConnected(phone: string | null) {
    const result = await confirmWaConnectionAction(slug, phone);
    if (result.success) {
      toast.success("WhatsApp berhasil terhubung!");
      setShowQr(false);
      router.refresh();
    } else {
      toast.error(result.error);
    }
  }

  // ── Putuskan (dari state terhubung — reset ke "aktif tapi belum scan") ─────

  async function handleDisconnect() {
    if (!confirm(
      "Putuskan koneksi WhatsApp?\n\n" +
      "Nomor HP akan di-logout dari WhatsApp Web (perlu scan QR ulang untuk sambung lagi) " +
      "dan semua notifikasi WA berhenti terkirim. Device tetap ada di server GOWA — " +
      "tidak perlu 'Aktifkan' ulang, cukup 'Scan QR' lagi.",
    )) return;
    setPending(true);
    try {
      const result = await disconnectWhatsAppAction(slug);
      if (!result.success) toast.error(result.error);
      else { toast.success("WhatsApp diputus."); router.refresh(); }
    } finally { setPending(false); }
  }

  // ── Nonaktifkan (dari state aktif-belum-scan — hapus config sepenuhnya) ───

  async function handleDeactivate() {
    if (!confirm(
      "Nonaktifkan WhatsApp Gateway?\n\n" +
      "Pengaturan lokal (device ID, toggle notifikasi) dihapus dan kembali ke status " +
      "'Belum Diaktifkan'. Device di server GOWA TIDAK dihapus — kalau 'Aktifkan' lagi " +
      "nanti, sistem akan pakai device yang sama (bukan bikin baru).",
    )) return;
    setPending(true);
    try {
      const result = await deactivateWhatsAppAction(slug);
      if (!result.success) toast.error(result.error);
      else { toast.success("WhatsApp Gateway dinonaktifkan."); router.refresh(); }
    } finally { setPending(false); }
  }

  // ── Simpan toggle notifikasi ───────────────────────────────────────────────

  async function handleSaveNotifs() {
    setSavingNotifs(true);
    try {
      const result = await saveWaNotificationSettingsAction(slug, notifs as Record<string, boolean>);
      if (result.error) toast.error(result.error);
      else toast.success("Pengaturan notifikasi disimpan.");
    } finally { setSavingNotifs(false); }
  }

  return (
    <div className="space-y-5">

      {/* ── Status koneksi ─────────────────────────────────────────────── */}
      <div className="flex items-start justify-between gap-4 rounded-xl border p-5">
        <div className="flex items-center gap-3">
          <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-lg ${
            isVerified ? "bg-green-100" : isConfigured ? "bg-amber-50" : "bg-muted"
          }`}>
            💬
          </div>
          <div>
            <p className="text-sm font-semibold">
              {isVerified
                ? "WhatsApp Terhubung"
                : isConfigured
                  ? "WhatsApp Diaktifkan — Belum Tersambung"
                  : "WhatsApp Belum Diaktifkan"}
            </p>
            <p className="text-xs text-muted-foreground">
              {isVerified && phoneNumber
                ? `Nomor: ${phoneNumber}`
                : isConfigured
                  ? "Scan QR untuk menghubungkan nomor WhatsApp."
                  : "Aktifkan untuk mulai setup."}
            </p>
          </div>
        </div>

        <div className="flex gap-2">
          {isVerified ? (
            <>
              <Button size="sm" variant="outline" onClick={() => setShowQr(true)} disabled={pending}>
                Scan Ulang
              </Button>
              <Button size="sm" variant="destructive" onClick={handleDisconnect} disabled={pending}>
                {pending ? "..." : "Putuskan"}
              </Button>
            </>
          ) : isConfigured ? (
            <>
              <Button size="sm" onClick={() => setShowQr(true)} disabled={pending}>
                Scan QR
              </Button>
              <Button size="sm" variant="outline" onClick={handleDeactivate} disabled={pending}>
                {pending ? "..." : "Nonaktifkan"}
              </Button>
            </>
          ) : (
            <Button size="sm" onClick={handleActivate} disabled={pending}>
              {pending ? "Mengaktifkan..." : "Aktifkan WhatsApp Gateway"}
            </Button>
          )}
        </div>
      </div>

      {/* ── Penjelasan tiga langkah, biar kepastian kapan device dibuat/dihapus jelas ─── */}
      <ol className="space-y-1.5 rounded-lg border border-dashed px-4 py-3 text-xs text-muted-foreground">
        <li className={isConfigured ? "text-foreground" : ""}>
          <strong>1. Aktifkan</strong> — device baru DIBUAT di server GOWA untuk tenant ini.
        </li>
        <li className={isVerified ? "text-foreground" : ""}>
          <strong>2. Scan QR</strong> — nomor WhatsApp ditautkan ke device tersebut.
        </li>
        <li>
          <strong>Putuskan / Nonaktifkan</strong> — hanya logout nomor + hapus pengaturan lokal.
          Device di GOWA <strong>tidak pernah dihapus</strong> oleh tombol manapun di sini —
          scan QR lagi kapan saja untuk menyambung ulang tanpa perlu Aktifkan dari nol.
        </li>
      </ol>

      {/* ── Info jika belum ada env vars ────────────────────────────────── */}
      {!process.env.NEXT_PUBLIC_WA_CONFIGURED && !isConfigured && (
        <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-800">
          Pastikan env vars <code>WHATSAPP_SERVICE_URL</code>, <code>WHATSAPP_API_USER</code>,
          dan <code>WHATSAPP_API_PASS</code> sudah diset di server sebelum menghubungkan.
        </div>
      )}

      {/* ── Toggle notifikasi (tampil hanya jika sudah terhubung) ─────── */}
      {isVerified && (
        <div className="space-y-5">
          {NOTIF_GROUPS.map((group) => (
            <fieldset key={group.label} className="space-y-2">
              <legend className="w-full border-b pb-1.5 text-sm font-semibold text-foreground">
                {group.label}
              </legend>
              {group.items.map((item) => (
                <NotifItemRow
                  key={item.key}
                  slug={slug}
                  item={item}
                  checked={notifs[item.key] ?? false}
                  onToggle={(v) => setNotifs((prev) => ({ ...prev, [item.key]: v }))}
                  disabled={savingNotifs}
                  customText={templateOverrides[item.key]}
                  onSaved={(key, text) => {
                    setTemplateOverrides((prev) => {
                      const next = { ...prev };
                      if (text === undefined) delete next[key];
                      else next[key] = text;
                      return next;
                    });
                  }}
                />
              ))}
            </fieldset>
          ))}

          <Button onClick={handleSaveNotifs} disabled={savingNotifs}>
            {savingNotifs ? "Menyimpan..." : "Simpan Pengaturan Notifikasi"}
          </Button>
        </div>
      )}

      {/* ── Modal QR ───────────────────────────────────────────────────── */}
      {showQr && (
        <QrModal
          slug={slug}
          onConnected={handleConnected}
          onClose={() => setShowQr(false)}
        />
      )}
    </div>
  );
}
