import type { EkosistemModulesConfig } from "@/lib/ekosistem-modules";
import type { MyEntry } from "@/lib/sinergi.server";
import { SinergiBox } from "@/components/ekosistem/ecosystem-picker";

/** Data sinergi saya per usaha/profesi/pesantren. Mengubahnya selalu di form entri itu sendiri. */
export function MyEntries({ entries, modules, baseUrl, sourceLabel }: {
  entries: MyEntry[]; modules: EkosistemModulesConfig; baseUrl: string;
  sourceLabel: (s: MyEntry["source"]) => string;
}) {
  const sources = (["usaha", "profesional", "pesantren"] as const).filter((s) => modules[s]);
  return (
    <SinergiBox>
      {entries.length === 0 && (
        <p className="text-sm text-muted-foreground">Belum ada data. Tambahkan dulu, lalu isi yang Anda sediakan dan yang Anda cari.</p>
      )}
      {entries.map((e) => (
        <div key={`${e.source}-${e.id}`} className="space-y-1 rounded-lg border border-border p-3 text-sm">
          <div className="flex items-start justify-between gap-2">
            <p className="font-medium">{e.title} <span className="text-xs font-normal text-muted-foreground">{sourceLabel(e.source)}</span></p>
            <a className="btn btn-outline-primary btn-xs shrink-0" href={`${baseUrl}/akun/${e.source}?edit=${e.id}`}>Ubah</a>
          </div>
          <p>Menyediakan: <span className="font-medium">{e.offered.join(", ") || "belum diisi"}</span></p>
          <p>Mencari: <span className="font-medium">{e.needed.join(", ") || "belum diisi"}</span></p>
          {!e.hasContact && <p className="text-xs text-amber-700">Belum ada kontak yang dibuka untuk umum, jadi anggota lain tidak bisa menghubungi.</p>}
        </div>
      ))}
      <div className="flex flex-wrap gap-2">
        {sources.map((s) => (
          <a key={s} className="btn btn-ghost btn-xs" href={`${baseUrl}/akun/${s}`}>Tambah {sourceLabel(s)}</a>
        ))}
      </div>
    </SinergiBox>
  );
}
