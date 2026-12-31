"use client";

import { ResponsiveTable } from "@/components/ui/responsive-table";

import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { CheckCircle2, XCircle, PauseCircle, PlayCircle, Clock } from "lucide-react";
import {
  approveMitraAction,
  rejectMitraAction,
  suspendMitraAction,
  reactivateMitraAction,
} from "./actions";

type Application = {
  id: string;
  memberName: string;
  memberNumber: string | null;
  businessName: string;
  businessSector: string;
  motivation: string | null;
  status: string;
  rejectionReason: string | null;
  appliedAt: string;
};

type Mitra = {
  id: string;
  memberName: string;
  businessName: string;
  businessBrand: string | null;
  status: string;
  suspensionReason: string | null;
  approvedAt: string;
};

type Props = {
  slug:         string;
  applications: Application[];
  mitras:       Mitra[];
  pendingCount: number;
};

const STATUS_BADGE: Record<string, { label: string; variant: "default" | "secondary" | "outline" | "destructive" }> = {
  pending:   { label: "Menunggu",    variant: "secondary"   },
  approved:  { label: "Disetujui",   variant: "default"     },
  rejected:  { label: "Ditolak",     variant: "destructive" },
  cancelled: { label: "Dibatalkan",  variant: "outline"     },
  active:    { label: "Aktif",       variant: "default"     },
  suspended: { label: "Disuspend",   variant: "destructive" },
};

const fmt = (d: string) =>
  new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short", year: "numeric" }).format(new Date(d));

export function MitraAdminClient({ slug, applications, mitras, pendingCount }: Props) {
  const [tab, setTab]         = useState<"applications" | "active">("applications");
  const [pending, setPending] = useState<string | null>(null);
  const [rejectId, setRejectId] = useState<string | null>(null);
  const [rejectReason, setRejectReason] = useState("");
  const [suspendId, setSuspendId] = useState<string | null>(null);
  const [suspendReason, setSuspendReason] = useState("");
  const [localApps, setLocalApps]   = useState(applications);
  const [localMitras, setLocalMitras] = useState(mitras);

  async function handleApprove(id: string) {
    setPending(id);
    const res = await approveMitraAction(slug, id);
    setPending(null);
    if (!res.error) {
      setLocalApps(prev => prev.map(a => a.id === id ? { ...a, status: "approved" } : a));
    } else {
      alert(res.error);
    }
  }

  async function handleReject() {
    if (!rejectId) return;
    setPending(rejectId);
    const res = await rejectMitraAction(slug, rejectId, rejectReason);
    setPending(null);
    if (!res.error) {
      setLocalApps(prev => prev.map(a => a.id === rejectId ? { ...a, status: "rejected", rejectionReason: rejectReason } : a));
      setRejectId(null);
      setRejectReason("");
    } else {
      alert(res.error);
    }
  }

  async function handleSuspend() {
    if (!suspendId) return;
    setPending(suspendId);
    const res = await suspendMitraAction(slug, suspendId, suspendReason);
    setPending(null);
    if (!res.error) {
      setLocalMitras(prev => prev.map(m => m.id === suspendId ? { ...m, status: "suspended", suspensionReason: suspendReason } : m));
      setSuspendId(null);
      setSuspendReason("");
    } else {
      alert(res.error);
    }
  }

  async function handleReactivate(id: string) {
    setPending(id);
    const res = await reactivateMitraAction(slug, id);
    setPending(null);
    if (!res.error) {
      setLocalMitras(prev => prev.map(m => m.id === id ? { ...m, status: "active", suspensionReason: null } : m));
    } else {
      alert(res.error);
    }
  }

  return (
    <div className="space-y-4">
      {/* Tab header */}
      <div className="flex gap-2 border-b border-border">
        {[
          { key: "applications", label: `Pengajuan${pendingCount > 0 ? ` (${pendingCount})` : ""}` },
          { key: "active",       label: `Mitra Aktif (${localMitras.length})` },
        ].map(({ key, label }) => (
          <button
            key={key}
            type="button"
            onClick={() => setTab(key as "applications" | "active")}
            className={`px-4 py-2 text-sm font-medium border-b-2 transition-colors -mb-px ${
              tab === key ? "border-primary text-foreground" : "border-transparent text-muted-foreground hover:text-foreground"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Tab: Pengajuan */}
      {tab === "applications" && (
        <ResponsiveTable
          rows={localApps} rowKey={(app) => app.id} empty="Belum ada pengajuan."
          columns={[
            { key: "name", header: "Pemohon", card: "title", className: "min-w-40", cell: (app) => (
              <><span className="font-medium">{app.memberName}</span>{app.memberNumber && <span className="block text-xs font-normal text-muted-foreground">ID: {app.memberNumber}</span>}</>
            ) },
            { key: "business", header: "Usaha", cell: (app) => <><span className="font-medium">{app.businessName}</span><span className="block text-xs text-muted-foreground">{app.businessSector}</span></> },
            { key: "motivation", header: "Catatan", className: "min-w-40", cell: (app) => (
              <span className="text-xs text-muted-foreground">
                {app.motivation && <span className="block italic">&quot;{app.motivation}&quot;</span>}
                {app.rejectionReason && <span className="block text-destructive">Alasan tolak: {app.rejectionReason}</span>}
                {!app.motivation && !app.rejectionReason && "—"}
              </span>
            ) },
            { key: "date", header: "Diajukan", cell: (app) => <span className="whitespace-nowrap text-muted-foreground">{fmt(app.appliedAt)}</span> },
            { key: "status", header: "Status", cell: (app) => <Badge variant={STATUS_BADGE[app.status]?.variant ?? "outline"}>{STATUS_BADGE[app.status]?.label ?? app.status}</Badge> },
            { key: "actions", header: "", card: "actions", cell: (app) => app.status === "pending" ? (
              <div className="flex justify-end gap-2">
                <Button size="sm" variant="default" disabled={pending === app.id} onClick={() => handleApprove(app.id)}><CheckCircle2 className="h-3.5 w-3.5 mr-1" />Setujui</Button>
                <Button size="sm" variant="outline" disabled={pending === app.id} onClick={() => { setRejectId(app.id); setRejectReason(""); }}><XCircle className="h-3.5 w-3.5 mr-1" />Tolak</Button>
              </div>
            ) : null },
          ]}
        />
      )}

      {/* Tab: Mitra Aktif */}
      {tab === "active" && (
        <ResponsiveTable
          rows={localMitras} rowKey={(m) => m.id} empty="Belum ada mitra aktif."
          columns={[
            { key: "name", header: "Mitra", card: "title", className: "min-w-40", cell: (m) => <span className="font-medium">{m.memberName}</span> },
            { key: "business", header: "Usaha", cell: (m) => (
              <>
                <span className="font-medium">{m.businessBrand ?? m.businessName}</span>
                {m.businessBrand && m.businessBrand !== m.businessName && ` (${m.businessName})`}
                {m.suspensionReason && <span className="block text-xs text-destructive">Alasan suspend: {m.suspensionReason}</span>}
              </>
            ) },
            { key: "date", header: "Bergabung", cell: (m) => <span className="whitespace-nowrap text-muted-foreground">{fmt(m.approvedAt)}</span> },
            { key: "status", header: "Status", cell: (m) => <Badge variant={STATUS_BADGE[m.status]?.variant ?? "outline"}>{STATUS_BADGE[m.status]?.label ?? m.status}</Badge> },
            { key: "actions", header: "", card: "actions", cell: (m) => m.status === "active" ? (
              <Button size="sm" variant="outline" disabled={pending === m.id} onClick={() => { setSuspendId(m.id); setSuspendReason(""); }}><PauseCircle className="h-3.5 w-3.5 mr-1" />Suspend</Button>
            ) : (
              <Button size="sm" variant="default" disabled={pending === m.id} onClick={() => handleReactivate(m.id)}><PlayCircle className="h-3.5 w-3.5 mr-1" />Aktifkan</Button>
            ) },
          ]}
        />
      )}

      {/* Modal Tolak */}
      {rejectId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
          <div className="bg-background rounded-xl border border-border p-6 w-full max-w-sm space-y-4">
            <h3 className="font-semibold">Tolak Pengajuan</h3>
            <div className="space-y-1.5">
              <label className="text-sm">Alasan penolakan (opsional)</label>
              <textarea
                rows={3}
                value={rejectReason}
                onChange={e => setRejectReason(e.target.value)}
                placeholder="Alasan penolakan untuk dikirim ke pemohon..."
                className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm resize-none"
              />
            </div>
            <div className="flex gap-2 justify-end">
              <Button variant="outline" onClick={() => setRejectId(null)}>Batal</Button>
              <Button variant="destructive" disabled={!!pending} onClick={handleReject}>Tolak Pengajuan</Button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Suspend */}
      {suspendId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
          <div className="bg-background rounded-xl border border-border p-6 w-full max-w-sm space-y-4">
            <h3 className="font-semibold">Suspend Mitra</h3>
            <div className="space-y-1.5">
              <label className="text-sm">Alasan suspend (opsional)</label>
              <textarea
                rows={3}
                value={suspendReason}
                onChange={e => setSuspendReason(e.target.value)}
                placeholder="Alasan suspend..."
                className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm resize-none"
              />
            </div>
            <div className="flex gap-2 justify-end">
              <Button variant="outline" onClick={() => setSuspendId(null)}>Batal</Button>
              <Button variant="destructive" disabled={!!pending} onClick={handleSuspend}>Suspend Mitra</Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
