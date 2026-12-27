"use client";

// Tombol "Susunan": daftar amanah + nama dari anggota/kontak, disisipkan sebagai tabel biasa (salinan, bisa diedit).
import { useEffect, useState } from "react";
import type { Editor, JSONContent } from "@tiptap/react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import type { ContactOption } from "./recipient-combobox";

const COLUMNS = [
  { id: "number", label: "Nomor Anggota" }, { id: "ikpm", label: "Nomor IKPM" }, { id: "stambuk", label: "Stambuk" },
  { id: "alumni", label: "Alumni" }, { id: "address", label: "Alamat" }, { id: "phone", label: "Nomor HP" },
  { id: "email", label: "Email" }, { id: "birth", label: "Tempat, Tgl Lahir" }, { id: "gender", label: "Jenis Kelamin" },
  { id: "note", label: "Keterangan (kosong)" },
] as const;
type Column = (typeof COLUMNS)[number]["id"];

type Person = { name: string } & Partial<Record<Column, string>>;
type Row = ({ group: string } | ({ amanah: string } & Person)) & { key: number };
type Member = {
  id: string; name: string; memberNumber: string | null; membershipNumber: string | null; graduationYear: number | null;
  stambuk: string | null; address: string | null; phone: string | null; email: string | null;
  gender: string | null; birthDate: string | null; birthPlace: string | null;
};

const fromMember = (m: Member): Person => ({
  name: m.name, number: m.membershipNumber ?? "", ikpm: m.memberNumber ?? "", stambuk: m.stambuk ?? "",
  alumni: m.graduationYear ? String(m.graduationYear) : "", address: m.address ?? "", phone: m.phone ?? "",
  email: m.email ?? "",
  gender: m.gender === "male" ? "Laki-laki" : m.gender === "female" ? "Perempuan" : "",
  birth: [m.birthPlace, m.birthDate && new Date(m.birthDate).toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" })].filter(Boolean).join(", "),
});

const field = "w-full rounded-md border border-border bg-background px-3 py-2 text-sm";
let nextKey = 1;

function tableJson(rows: Row[], columns: Column[], heading: string): JSONContent {
  const picked = COLUMNS.filter((c) => columns.includes(c.id));
  const title = (c: (typeof COLUMNS)[number]) => (c.id === "note" ? "Keterangan" : c.label);
  const cell = (text: string, bold = false, colspan = 1) => ({
    type: "tableCell", attrs: { colspan },
    content: [{ type: "paragraph", ...(text && { content: [{ type: "text", text, ...(bold && { marks: [{ type: "bold" }] }) }] }) }],
  });
  const row = (content: JSONContent[]) => ({ type: "tableRow", content });
  return {
    type: "table",
    content: [
      row([heading.trim() || "Amanah", "Nama", ...picked.map(title)].map((t) => cell(t, true))),
      ...rows.map((r) => row("group" in r
        ? [cell(r.group, true, 2 + picked.length)]
        : [cell(r.amanah), cell(r.name), ...picked.map((c) => cell(r[c.id] ?? ""))])),
    ],
  };
}

export function SusunanButton({ editor, slug, contacts }: { editor: Editor; slug: string; contacts: ContactOption[] }) {
  const [open, setOpen] = useState(false);
  const [rows, setRows] = useState<Row[]>([]);
  const [columns, setColumns] = useState<Column[]>(["number"]);
  const [amanah, setAmanah] = useState("");
  const [heading, setHeading] = useState("Amanah");
  const [name, setName] = useState("");
  const [members, setMembers] = useState<Member[]>([]);

  useEffect(() => {
    const q = name.trim();
    if (q.length < 2) { setMembers([]); return; }
    const controller = new AbortController();
    const timer = setTimeout(() => {
      fetch(`/api/ref/tenant-members?slug=${encodeURIComponent(slug)}&search=${encodeURIComponent(q)}&status=all&page=1`, { signal: controller.signal })
        .then((r) => r.json()).then((d: { items?: Member[] }) => setMembers(d.items?.slice(0, 8) ?? [])).catch(() => {});
    }, 300);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [name, slug]);

  const matched = name.trim().length >= 2
    ? contacts.filter((c) => c.name.toLowerCase().includes(name.trim().toLowerCase())).slice(0, 5) : [];

  function add(person: Person) {
    setRows((all) => [...all, { key: nextKey++, amanah: amanah.trim(), ...person }]);
    // Amanah dikosongkan: nama berikutnya di bawahnya masuk amanah yang sama, seperti susunan pada umumnya
    setAmanah(""); setName(""); setMembers([]);
  }
  function insert() {
    // Kursor di dalam tabel: sisipkan SESUDAH tabel itu, bukan ke dalam selnya
    const { $from, from, to } = editor.state.selection;
    let after: number | null = null;
    for (let d = $from.depth; d > 0; d--) if ($from.node(d).type.name === "table") after = $from.after(d);
    editor.chain().focus().insertContentAt(after ?? { from, to }, [tableJson(rows, columns, heading), { type: "paragraph" }]).run();
  }
  const typed = (): Person => ({ name: name.trim() });

  return (
    <>
      <button type="button" title="Susunan: nama diambil dari anggota atau kontak" onMouseDown={(e) => e.preventDefault()}
        onClick={() => setOpen(true)} className="inline-flex h-8 items-center rounded px-1.5 text-xs hover:bg-muted">
        Susunan
      </button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-2xl">
          <DialogHeader><DialogTitle>Susunan nama</DialogTitle></DialogHeader>
          <label className="flex items-center gap-2 text-sm">
            <span className="shrink-0 text-muted-foreground">Judul kolom pertama:</span>
            <input className={field} value={heading} onChange={(e) => setHeading(e.target.value)} />
          </label>
          <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
            <span className="w-full text-muted-foreground">Kolom setelah Nama (centang yang dibutuhkan):</span>
            {COLUMNS.map((c) => (
              <label key={c.id} className="flex items-center gap-1.5">
                <input type="checkbox" checked={columns.includes(c.id)}
                  onChange={(e) => setColumns((v) => e.target.checked ? [...v, c.id] : v.filter((x) => x !== c.id))} /> {c.label}
              </label>
            ))}
          </div>

          <div className="grid gap-2 sm:grid-cols-2">
            <input className={field} placeholder="Amanah, mis. Ketua 1 (boleh kosong)" value={amanah} onChange={(e) => setAmanah(e.target.value)} />
            <input className={field} placeholder="Cari nama anggota atau kontak…" value={name} onChange={(e) => setName(e.target.value)} />
          </div>
          {name.trim().length >= 2 && (
            <div className="max-h-48 overflow-y-auto rounded-md border border-border text-sm">
              {members.map((m) => (
                <button key={m.id} type="button" className="block w-full px-3 py-1.5 text-left hover:bg-muted"
                  onClick={() => add(fromMember(m))}>
                  {m.name} <span className="text-xs text-muted-foreground">anggota · {m.membershipNumber || m.memberNumber || "belum ada nomor"}</span>
                </button>
              ))}
              {matched.map((c) => (
                <button key={c.id} type="button" className="block w-full px-3 py-1.5 text-left hover:bg-muted"
                  onClick={() => add({ name: c.name, address: c.address ?? "", phone: c.phone ?? "", email: c.email ?? "" })}>
                  {c.name} <span className="text-xs text-muted-foreground">kontak</span>
                </button>
              ))}
              <button type="button" className="block w-full px-3 py-1.5 text-left text-primary hover:bg-muted" onClick={() => add(typed())}>
                Pakai “{name.trim()}” tanpa data
              </button>
            </div>
          )}
          <button type="button" className="self-start text-xs text-primary underline disabled:opacity-50" disabled={!amanah.trim()}
            onClick={() => { setRows((all) => [...all, { key: nextKey++, group: amanah.trim() }]); setAmanah(""); }}>
            + Jadikan isian Amanah sebagai baris judul
          </button>

          <div className="divide-y divide-border rounded-md border border-border text-sm">
            {rows.length === 0 && <p className="px-3 py-4 text-center text-muted-foreground">Belum ada nama.</p>}
            {rows.map((r) => (
              <div key={r.key} className="flex items-center gap-3 px-3 py-1.5">
                {"group" in r ? <span className="flex-1 font-semibold">{r.group}</span> : (
                  <><span className="w-40 shrink-0 truncate text-muted-foreground">{r.amanah}</span>
                    <span className="flex-1 truncate">{r.name}</span>
                    <span className="text-xs text-muted-foreground">{r.number || r.ikpm || r.phone}</span></>
                )}
                <button type="button" className="text-xs text-destructive" onClick={() => setRows((all) => all.filter((x) => x.key !== r.key))}>Hapus</button>
              </div>
            ))}
          </div>
          <button type="button" className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground disabled:opacity-50"
            disabled={rows.length === 0}
            onClick={() => { insert(); setRows([]); setOpen(false); }}>
            Sisipkan tabel ke surat
          </button>
        </DialogContent>
      </Dialog>
    </>
  );
}
