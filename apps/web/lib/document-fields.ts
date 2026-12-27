// Blok "Rincian" (label : isian) — satu sumber ukuran untuk editor di layar dan HTML hasil cetak.
export const FIELD_WIDTHS = [25, 35, 50] as const; // mm: sempit, sedang, lebar
export const DEFAULT_FIELD_WIDTH = 35;

/** Lebar kolom label hanya boleh salah satu pilihan — JSON dari klien tidak tepercaya. */
export const fieldWidth = (value: unknown): number =>
  (FIELD_WIDTHS as readonly number[]).includes(Number(value)) ? Number(value) : DEFAULT_FIELD_WIDTH;

const TEXT = "text-align:left;white-space:break-spaces;overflow-wrap:break-word;font-variant-ligatures:none;min-height:1.6em";
export const FIELD_STYLE = {
  list:  "margin:0 0 8px",
  // width:100% WAJIB: tanpa itu baris menyempit di sebelah pengganjal halaman, bukannya pindah ke bawahnya
  row:   "display:flex;width:100%;align-items:flex-start;break-inside:avoid",
  label: (width: number) => `flex:none;width:${width}mm;padding-right:2mm;${TEXT}`,
  value: `flex:1;min-width:0;position:relative;padding-left:1em;${TEXT}`,
  colon: "position:absolute;left:0",
};
