// Scan/berkas asli surat masuk. Disimpan di bucket privat; daftar di letters.attachment_urls.
export type LetterScan = { key: string; name: string; size: number; type: string };
export const MAX_SCAN_BYTES = 5 * 1024 * 1024;
export const MAX_SCANS = 10;

/** Hanya kunci di bawah folder scan surat INI — tidak boleh menunjuk berkas privat lain. */
export const scanList = (v: unknown, letterId: string): LetterScan[] =>
  Array.isArray(v) ? v.filter((x): x is LetterScan => !!x && typeof x === "object"
    && typeof (x as LetterScan).key === "string" && (x as LetterScan).key.startsWith(`letters/scan/${letterId}/`)) : [];
