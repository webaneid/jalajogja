"use client";

// Satu isian per variabel {{…}} yang ada di isi surat — diketik sekali, tampil di semua tempat.
import { useState } from "react";
import { RECIPIENT_VARS, SIGNATURE_VARS, VAR_PREFIX, extractVariables, isDateVariable, isDerived, variableValues } from "@/lib/letter-variables";

export function LetterVariablesPanel({ body, values, onChange }: {
  body: string; values: Record<string, string>; onChange: (next: Record<string, string>) => void;
}) {
  const names = extractVariables(body);
  if (!names.length) return <RecipientVariables />;
  const resolved = variableValues(values);
  const label = (n: string) => n.charAt(0).toUpperCase() + n.slice(1).replace(/_/g, " ");

  return (
    <>
    <RecipientVariables />
    <div className="rounded-lg border border-border">
      <div className="border-b border-border bg-muted/5 px-4 py-3">
        <p className="text-sm font-medium">Isian surat</p>
        <p className="text-xs text-muted-foreground">
          Diisi sekali, tercetak di semua tempat yang memakai variabel itu. Hasilnya terlihat di halaman detail dan PDF.
        </p>
      </div>
      <div className="grid gap-3 px-4 py-4 sm:grid-cols-2">
        {names.map((name) => (
          <div key={name}>
            <label htmlFor={`var-${name}`} className="text-xs text-muted-foreground">
              {label(name)} <code className="font-mono">{`{{${name}}}`}</code>
            </label>
            {isDerived(name, names) && !values[VAR_PREFIX + name] ? (
              <p className="mt-0.5 rounded border border-dashed border-border px-3 py-2 text-sm text-muted-foreground">
                {resolved.hari ?? "Terisi otomatis dari tanggal"}
              </p>
            ) : (
              <input
                id={`var-${name}`}
                type={isDateVariable(name) ? "date" : "text"}
                maxLength={300}
                value={values[VAR_PREFIX + name] ?? ""}
                onChange={(e) => onChange({ ...values, [VAR_PREFIX + name]: e.target.value })}
                className="mt-0.5 w-full rounded border border-input bg-background px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-ring"
              />
            )}
          </div>
        ))}
      </div>
    </div>
    </>
  );
}

function RecipientVariables() {
  const [copied, setCopied] = useState("");
  return (
    <details className="mb-3 rounded-lg border border-border px-4 py-3 text-sm">
      <summary className="cursor-pointer font-medium">Variabel penerima &amp; tanda tangan</summary>
      <p className="my-2 text-xs text-muted-foreground">
        Klik untuk menyalin, lalu tempel di isi surat. Datanya diambil dari anggota atau kontak yang dipilih di &quot;Kepada&quot;.
      </p>
      <div className="flex flex-wrap gap-1.5">
        {[...RECIPIENT_VARS, ...SIGNATURE_VARS].map(({ v, desc }) => (
          <button key={v} type="button" title={v} className="rounded border border-border px-2 py-1 text-xs hover:bg-muted/40"
            onClick={() => { void navigator.clipboard.writeText(v); setCopied(v); }}>
            {desc} {copied === v ? "✓ disalin" : ""}
          </button>
        ))}
      </div>
    </details>
  );
}
