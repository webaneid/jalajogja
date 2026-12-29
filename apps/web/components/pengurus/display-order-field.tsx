// "Urutan Tampil" di susunan pengurus publik — hanya 0 (koordinator) dan 1.
export function DisplayOrderField({ value, onChange }: { value: 0 | 1; onChange: (value: 0 | 1) => void }) {
  return (
    <fieldset className="space-y-1">
      <legend className="text-xs text-muted-foreground">Urutan Tampil</legend>
      <div className="flex gap-4 text-sm">
        {([[0, "0 — Koordinator"], [1, "1 — Anggota"]] as const).map(([order, label]) => (
          <label key={order} className="flex cursor-pointer items-center gap-2">
            <input type="radio" checked={value === order} onChange={() => onChange(order)} className="accent-primary" />
            {label}
          </label>
        ))}
      </div>
      <p className="text-xs text-muted-foreground">
        Koordinator tampil paling depan di barisan divisinya, dengan latar warna utama organisasi di halaman publik.
      </p>
    </fieldset>
  );
}
