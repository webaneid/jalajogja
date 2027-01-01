// Halaman verifikasi tanda tangan digital — PUBLIC, tanpa auth (kecuali coretan: hanya pengurus)
// Siapapun bisa scan QR Code dan melihat validitas TTD
import { createTenantDb, db, members, tenants } from "@jalajogja/db";
import { eq, sql } from "drizzle-orm";
import { notFound } from "next/navigation";
import { isUuid } from "@/lib/address-book";
import { signatureSourceId } from "@/lib/letter-content.server";
import { CheckCircle2, XCircle, Shield } from "lucide-react";
import { generateQrDataUrl, buildVerifyUrl } from "@/lib/qr-code";
import { tenantQrColor } from "@/lib/qr-color.server";
import { findMinutesSignature } from "@/lib/minutes-sign.server";
import { findReportSignature } from "@/lib/report-sign.server";
import { findProducerTermAcceptance } from "@/lib/producer-terms.server";
import { getTenantAccess } from "@/lib/tenant";
import { hasReadAccess } from "@/lib/permissions";
import { hasReportModule } from "@/lib/activities";
import { rupiah } from "@/lib/report-fields";
import { PublicButton } from "@/components/website/public/ui/public-button";

export const metadata = { robots: { index: false, follow: false } };

export default async function VerifyPage({
  params,
  searchParams,
}: {
  params: Promise<{ tenant: string; hash: string }>;
  searchParams: Promise<{ s?: string }>;
}) {
  const { tenant: slug, hash } = await params;
  const { s: copyId } = await searchParams;

  // Cek tenant valid
  const [tenant] = await db
    .select({ id: tenants.id, name: tenants.name, isActive: tenants.isActive })
    .from(tenants)
    .where(eq(tenants.slug, slug))
    .limit(1);

  if (!tenant || !tenant.isActive) notFound();

  const { db: tenantDb, schema } = createTenantDb(slug);

  // Cari signature by hash
  const [sig] = await tenantDb
    .select()
    .from(schema.letterSignatures)
    .where(eq(schema.letterSignatures.verificationHash, hash))
    .limit(1);

  // Bukan tanda tangan surat → coba persetujuan Syarat & Ketentuan Produsen (docs/arsitektur-portal-produsen.md § 28).
  // Tabel belum ada (migration 0090 belum jalan) = dianggap tidak ditemukan, bukan galat.
  if (!sig) {
    const term = await findProducerTermAcceptance(slug, hash);
    if (term) {
      const verifyUrl = buildVerifyUrl(slug, hash);
      const qrDataUrl = await generateQrDataUrl(verifyUrl, await tenantQrColor(slug));
      return (
        <VerifyLayout orgName={tenant.name} valid>
          <div className="flex items-center gap-3 text-green-600">
            <CheckCircle2 className="h-7 w-7 shrink-0" />
            <div>
              <p className="font-semibold text-base">Tanda Tangan Valid</p>
              <p className="text-sm text-muted-foreground">Persetujuan syarat &amp; ketentuan produsen {tenant.name}</p>
            </div>
          </div>
          <div className="rounded-lg border border-border divide-y divide-border text-sm">
            <div className="px-4 py-2.5 grid grid-cols-[140px_1fr]">
              <span className="text-muted-foreground">Dokumen</span>
              <span>{term.title} (versi {term.version})</span>
            </div>
            <div className="px-4 py-2.5 grid grid-cols-[140px_1fr]">
              <span className="text-muted-foreground">Penandatangan</span>
              <span className="font-medium">{term.producerName}</span>
            </div>
            <div className="px-4 py-2.5 grid grid-cols-[140px_1fr]">
              <span className="text-muted-foreground">Waktu TTD</span>
              <span>{new Date(term.signedAt).toLocaleString("id-ID", { dateStyle: "full", timeStyle: "short", timeZone: "Asia/Jakarta" })}</span>
            </div>
          </div>
          <div className="flex items-start gap-5">
            <div className="shrink-0">
              <img src={qrDataUrl} alt="QR Code verifikasi" width={120} height={120} className="rounded border border-border" />
            </div>
            <div className="min-w-0 space-y-1">
              <p className="text-xs text-muted-foreground">Hash verifikasi</p>
              <p className="font-mono text-[11px] break-all text-muted-foreground bg-muted/30 rounded p-2">{hash}</p>
            </div>
          </div>
        </VerifyLayout>
      );
    }
    const signed = await findReportSignature(slug, hash);
    if (signed) {
      // Coretan hanya untuk pengurus tenant ini yang sedang login
      const access = await getTenantAccess(slug);
      const showDrawing = !!signed.drawing && !!access;
      const showOriginal = !!access && hasReportModule(access.tenant.tenantType) && hasReadAccess(access.tenantUser, "laporan");
      const summary = signed.summary;
      return (
        <VerifyLayout orgName={tenant.name} valid>
          <div className="flex items-center gap-3 text-green-600">
            <CheckCircle2 className="h-7 w-7 shrink-0" />
            <div>
              <p className="font-semibold text-base">Tanda Tangan Valid</p>
              <p className="text-sm text-muted-foreground">Laporan Tahunan {signed.year} {tenant.name}</p>
            </div>
          </div>
          <div className="rounded-lg border border-border divide-y divide-border text-sm">
            {[
              ["Penandatangan", signed.name],
              ["Jabatan", signed.position],
              ["Waktu TTD", signed.signedAt!.toLocaleString("id-ID", { dateStyle: "full", timeStyle: "short", timeZone: "Asia/Jakarta" })],
            ].map(([k, v]) => (
              <div key={k} className="px-4 py-2.5 grid grid-cols-[140px_1fr]">
                <span className="text-muted-foreground">{k}</span><span>{v}</span>
              </div>
            ))}
          </div>
          {summary && (
            <div className="space-y-2">
              <p className="text-sm font-semibold">Ringkasan keuangan yang ditandatangani</p>
              {summary.filled ? (
                <div className="rounded-lg border border-border divide-y divide-border text-sm">
                  {([["Total pemasukan", summary.income], ["Total pengeluaran", summary.expense], ["Saldo akhir", summary.closing]] as const).map(([k, v]) => (
                    <div key={k} className="px-4 py-2.5 grid grid-cols-[140px_1fr]">
                      <span className="text-muted-foreground">{k}</span><span className="font-medium">{rupiah(v)}</span>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-muted-foreground">Keuangan tidak diisi pada laporan ini.</p>
              )}
              <p className="text-xs text-muted-foreground">Cocokkan dengan dokumen di tangan Anda. Bila berbeda, dokumen tersebut sudah diubah.</p>
            </div>
          )}
          {showOriginal && (
            <PublicButton href={`/api/reports/${signed.reportId}/pdf?slug=${slug}`} variant="outline-dark" size="md" icon="external" className="btn-full" target="_blank">
              Lihat dokumen asli
            </PublicButton>
          )}
          {showDrawing && (
            <div className="rounded-lg border border-border bg-white p-4 text-center">
              <img src={`data:image/png;base64,${signed.drawing}`} alt={`Coretan tanda tangan ${signed.name}`} className="mx-auto max-h-40" />
            </div>
          )}
        </VerifyLayout>
      );
    }
    const minutes = await findMinutesSignature(slug, hash);
    if (minutes) {
      const leader = minutes.role === "leader";
      return (
        <VerifyLayout orgName={tenant.name} valid>
          <div className="flex items-center gap-3 text-green-600">
            <CheckCircle2 className="h-7 w-7 shrink-0" />
            <div>
              <p className="font-semibold text-base">Tanda Tangan Valid</p>
              <p className="text-sm text-muted-foreground">Notulen rapat {tenant.name}</p>
            </div>
          </div>
          <div className="rounded-lg border border-border divide-y divide-border text-sm">
            {[
              ["Perihal", minutes.title],
              ["Tanggal rapat", minutes.meetingDate],
              ["Penandatangan", leader ? minutes.leaderName : minutes.notulisName],
              ["Sebagai", leader ? `Pimpinan Rapat (${minutes.leaderPosition})` : "Notulis"],
              ["Waktu TTD", minutes.signedAt!.toLocaleString("id-ID", { dateStyle: "full", timeStyle: "short", timeZone: "Asia/Jakarta" })],
            ].map(([k, v]) => (
              <div key={k} className="px-4 py-2.5 grid grid-cols-[140px_1fr]">
                <span className="text-muted-foreground">{k}</span><span>{v}</span>
              </div>
            ))}
          </div>
        </VerifyLayout>
      );
    }
    // Tanda tangan penerima surat (tanpa nomor HP/alamat: halaman ini publik)
    const [consent] = await tenantDb
      .select({
        answer: schema.letterConsents.answer, name: sql<string>`${schema.letterConsents.data}->>'name'`, title: sql<string>`${schema.letterConsents.statement}->>'title'`, method: sql<string | null>`${schema.letterConsents.data}->>'verifiedVia'`,
        answeredAt: schema.letterConsents.answeredAt, number: schema.letters.letterNumber, subject: schema.letters.subject, recipient: schema.letters.recipient,
      })
      .from(schema.letterConsents)
      .innerJoin(schema.letters, eq(schema.letters.id, schema.letterConsents.letterId))
      .where(eq(schema.letterConsents.verificationHash, hash))
      .limit(1)
      .catch(() => []);   // migration 0119 belum jalan = tidak ditemukan
    if (consent?.answeredAt) {
      return (
        <VerifyLayout orgName={tenant.name} valid>
          <div className="flex items-center gap-3 text-green-600">
            <CheckCircle2 className="h-7 w-7 shrink-0" />
            <div>
              <p className="font-semibold text-base">Jawaban Tercatat</p>
              <p className="text-sm text-muted-foreground">{consent.title}</p>
            </div>
          </div>
          <div className="rounded-lg border border-border divide-y divide-border text-sm">
            {[
              ["Ditujukan kepada", consent.recipient],
              ["Nama pengisi", consent.name],
              ["Jawaban", consent.answer === "yes" ? "Bersedia" : "Tidak bersedia"],
              ...(consent.method?.startsWith("6 digit") ? [["Cara verifikasi", consent.method]] : []),
              ["Nomor surat", consent.number],
              ["Perihal", consent.subject],
              ["Waktu", consent.answeredAt.toLocaleString("id-ID", { dateStyle: "full", timeStyle: "short", timeZone: "Asia/Jakarta" })],
            ].map(([k, v]) => (
              <div key={k} className="px-4 py-2.5 grid grid-cols-[140px_1fr]">
                <span className="text-muted-foreground">{k}</span><span>{v || "—"}</span>
              </div>
            ))}
          </div>
        </VerifyLayout>
      );
    }
    // Jika hash tidak ditemukan — tampilkan invalid, bukan 404
    return <VerifyLayout orgName={tenant.name} valid={false} />;
  }

  // QR pada salinan per penerima membawa id salinannya: tampilkan nomor salinan itu, hanya bila ia
  // benar memakai tanda tangan ini
  const shownId = isUuid(copyId) && (await signatureSourceId(tenantDb, schema, copyId)) === sig.letterId ? copyId : sig.letterId;

  // Fetch surat
  const [letter] = await tenantDb
    .select({
      id:           schema.letters.id,
      letterNumber: schema.letters.letterNumber,
      subject:      schema.letters.subject,
      letterDate:   schema.letters.letterDate,
      type:         schema.letters.type,
    })
    .from(schema.letters)
    .where(eq(schema.letters.id, shownId))
    .limit(1);

  // Fetch officer
  const [officer] = await tenantDb
    .select({
      id:         schema.officers.id,
      memberId:   schema.officers.memberId,
      position:   schema.officers.position,
      divisionId: schema.officers.divisionId,
    })
    .from(schema.officers)
    .where(eq(schema.officers.id, sig.officerId))
    .limit(1);

  // Fetch nama anggota
  const [member] = officer
    ? await db
        .select({ name: members.name })
        .from(members)
        .where(eq(members.id, officer.memberId))
        .limit(1)
    : [null];

  // Fetch nama divisi
  const [division] = officer?.divisionId
    ? await tenantDb
        .select({ name: schema.divisions.name })
        .from(schema.divisions)
        .where(eq(schema.divisions.id, officer.divisionId))
        .limit(1)
    : [null];

  // Generate QR untuk ditampilkan ulang di halaman ini
  const verifyUrl = buildVerifyUrl(slug, hash);
  const qrDataUrl = await generateQrDataUrl(verifyUrl, await tenantQrColor(slug));

  const ROLE_LABELS: Record<string, string> = {
    signer:   "Penandatangan",
    approver: "Penyetuju",
    witness:  "Saksi",
  };

  const LETTER_TYPE_LABELS: Record<string, string> = {
    outgoing: "Surat Keluar",
    incoming: "Surat Masuk",
    internal: "Nota Dinas",
  };

  return (
    <VerifyLayout orgName={tenant.name} valid>
      {/* Status valid */}
      <div className="flex items-center gap-3 text-green-600">
        <CheckCircle2 className="h-7 w-7 shrink-0" />
        <div>
          <p className="font-semibold text-base">Tanda Tangan Valid</p>
          <p className="text-sm text-muted-foreground">
            Dokumen ini telah ditandatangani secara digital oleh {tenant.name}
          </p>
        </div>
      </div>

      {copyId && shownId !== copyId && (
        <p className="rounded-md border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
          Salinan yang Anda pindai sudah tidak terkait dengan tanda tangan ini (dihapus atau diganti). Data di bawah
          adalah surat induknya.
        </p>
      )}

      {/* Info surat */}
      {letter && (
        <div className="rounded-lg border border-border divide-y divide-border text-sm">
          <div className="px-4 py-2.5 grid grid-cols-[140px_1fr]">
            <span className="text-muted-foreground">Jenis</span>
            <span>{LETTER_TYPE_LABELS[letter.type] ?? letter.type}</span>
          </div>
          {letter.letterNumber && (
            <div className="px-4 py-2.5 grid grid-cols-[140px_1fr]">
              <span className="text-muted-foreground">Nomor Surat</span>
              <span className="font-mono">{letter.letterNumber}</span>
            </div>
          )}
          <div className="px-4 py-2.5 grid grid-cols-[140px_1fr]">
            <span className="text-muted-foreground">Perihal</span>
            <span>{letter.subject || "—"}</span>
          </div>
          <div className="px-4 py-2.5 grid grid-cols-[140px_1fr]">
            <span className="text-muted-foreground">Tanggal Surat</span>
            <span>{letter.letterDate}</span>
          </div>
        </div>
      )}

      {/* Info penandatangan */}
      <div className="rounded-lg border border-border divide-y divide-border text-sm">
        <div className="px-4 py-2.5 grid grid-cols-[140px_1fr]">
          <span className="text-muted-foreground">Penandatangan</span>
          <span className="font-medium">{member?.name ?? "—"}</span>
        </div>
        <div className="px-4 py-2.5 grid grid-cols-[140px_1fr]">
          <span className="text-muted-foreground">Jabatan</span>
          <span>{officer?.position ?? "—"}</span>
        </div>
        {division && (
          <div className="px-4 py-2.5 grid grid-cols-[140px_1fr]">
            <span className="text-muted-foreground">Divisi</span>
            <span>{division.name}</span>
          </div>
        )}
        <div className="px-4 py-2.5 grid grid-cols-[140px_1fr]">
          <span className="text-muted-foreground">Peran</span>
          <span>{ROLE_LABELS[sig.role] ?? sig.role}</span>
        </div>
        <div className="px-4 py-2.5 grid grid-cols-[140px_1fr]">
          <span className="text-muted-foreground">Waktu TTD</span>
          <span>{sig.signedAt ? new Date(sig.signedAt).toLocaleString("id-ID", { dateStyle: "full", timeStyle: "short", timeZone: "Asia/Jakarta" }) : "—"}</span>
        </div>
      </div>

      {/* Hash + QR */}
      <div className="flex items-start gap-5">
        <div className="shrink-0">
          <img
            src={qrDataUrl}
            alt="QR Code verifikasi"
            width={120}
            height={120}
            className="rounded border border-border"
          />
        </div>
        <div className="min-w-0 space-y-1">
          <p className="text-xs text-muted-foreground">Hash verifikasi</p>
          <p className="font-mono text-[11px] break-all text-muted-foreground bg-muted/30 rounded p-2">{hash}</p>
        </div>
      </div>
    </VerifyLayout>
  );
}

// ─── Layout wrapper ───────────────────────────────────────────────────────────

function VerifyLayout({
  orgName,
  valid,
  children,
}: {
  orgName: string;
  valid: boolean;
  children?: React.ReactNode;
}) {
  return (
    <div className="min-h-screen bg-background flex flex-col">
      {/* Header minimal */}
      <header className="border-b border-border bg-card px-6 py-4">
        <div className="max-w-lg mx-auto flex items-center gap-2">
          <Shield className="h-5 w-5 text-primary" />
          <span className="font-semibold text-sm">{orgName}</span>
          <span className="text-xs text-muted-foreground ml-1">· Verifikasi Dokumen</span>
        </div>
      </header>

      {/* Konten */}
      <main className="flex-1 flex items-start justify-center px-4 py-10">
        <div className="w-full max-w-lg space-y-5">
          {!valid && (
            <div className="flex items-center gap-3 text-destructive">
              <XCircle className="h-7 w-7 shrink-0" />
              <div>
                <p className="font-semibold text-base">Tanda Tangan Tidak Valid</p>
                <p className="text-sm text-muted-foreground">
                  Hash ini tidak ditemukan dalam sistem {orgName}.
                  Periksa kembali tautan atau kode QR yang dipindai.
                </p>
              </div>
            </div>
          )}
          {children}
        </div>
      </main>

      {/* Footer */}
      <footer className="border-t border-border px-6 py-4 text-center text-xs text-muted-foreground">
        Verifikasi otomatis surat digital
      </footer>
    </div>
  );
}
