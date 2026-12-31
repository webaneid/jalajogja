"use client";

// Daftar hadir: cari pengurus/anggota/kontak; tamu baru ditambahkan sekali ke Kontak Surat.
import { useEffect, useState, useTransition } from "react";
import { toast } from "sonner";
import { Plus, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Combobox } from "@/components/ui/combobox";
import { ATTENDANCE_OPTIONS } from "@/lib/minutes";
import type { Attendance, MinutesAttendee } from "@jalajogja/db";
import { addGuestAction, searchPeopleAction } from "@/app/(dashboard)/app/[tenant]/notulensi/actions";

type Person = Awaited<ReturnType<typeof searchPeopleAction>>[number];
const EMPTY_GUEST = { name: "", title: "", organization: "" };

export function PeoplePicker({ slug, value, onChange, editable }: {
  slug: string; value: MinutesAttendee[]; onChange: (v: MinutesAttendee[]) => void; editable: boolean;
}) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<Person[]>([]);
  const [guest, setGuest] = useState<typeof EMPTY_GUEST | null>(null);
  const [pending, start] = useTransition();

  useEffect(() => {
    let stale = false;
    const timer = setTimeout(async () => {
      const found = query.trim().length < 2 ? [] : await searchPeopleAction(slug, query);
      if (!stale) setResults(found);
    }, 300);
    return () => { stale = true; clearTimeout(timer); };
  }, [slug, query]);

  function add(p: Person) {
    if (!value.some((a) => a.id === p.id)) onChange([...value, { ...p, status: "hadir" }]);
  }

  function saveGuest() {
    start(async () => {
      const res = await addGuestAction(slug, guest!);
      if (!res.success) { toast.error(res.error); return; }
      add(res.person);
      setGuest(null);
    });
  }

  return (
    <div className="space-y-3">
      {value.length > 0 && (
        <ul className="divide-y divide-border rounded-lg border border-border">
          {value.map((a) => (
            <li key={a.id} className="flex flex-wrap items-center gap-2 p-2">
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium">{a.name}</p>
                <p className="truncate text-xs text-muted-foreground">{a.note}</p>
              </div>
              <Combobox className="w-36" value={a.status} disabled={!editable} options={ATTENDANCE_OPTIONS}
                onValueChange={(v) => v && onChange(value.map((x) => (x.id === a.id ? { ...x, status: v as Attendance } : x)))} />
              {editable && (
                <button type="button" aria-label={`Hapus ${a.name}`} onClick={() => onChange(value.filter((x) => x.id !== a.id))}
                  className="rounded p-1 text-muted-foreground hover:text-destructive"><X className="size-4" /></button>
              )}
            </li>
          ))}
        </ul>
      )}

      {editable && (
        <>
          <Combobox
            value=""
            options={results.filter((p) => !value.some((a) => a.id === p.id)).map((p) => ({ value: p.id, label: `${p.name} — ${p.note}` }))}
            onSearchChange={setQuery}
            onValueChange={(id) => { const p = results.find((x) => x.id === id); if (p) add(p); }}
            placeholder="Tambah peserta..."
            searchPlaceholder="Ketik minimal 2 huruf nama"
            emptyText="Tidak ditemukan."
          />
          {guest ? (
            <div className="space-y-2 rounded-lg border border-border p-3">
              <Input placeholder="Nama tamu *" value={guest.name} maxLength={150} onChange={(e) => setGuest({ ...guest, name: e.target.value })} />
              <Input placeholder="Jabatan" value={guest.title} maxLength={150} onChange={(e) => setGuest({ ...guest, title: e.target.value })} />
              <Input placeholder="Instansi" value={guest.organization} maxLength={150} onChange={(e) => setGuest({ ...guest, organization: e.target.value })} />
              <div className="flex gap-2">
                <Button type="button" size="sm" disabled={pending} onClick={saveGuest}>Simpan tamu</Button>
                <Button type="button" size="sm" variant="ghost" onClick={() => setGuest(null)}>Batal</Button>
              </div>
            </div>
          ) : (
            <button type="button" onClick={() => setGuest(EMPTY_GUEST)} className="flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
              <Plus className="size-4" /> Tamu luar yang belum terdaftar
            </button>
          )}
        </>
      )}
    </div>
  );
}
