// Jenis file yang boleh jadi Dokumen — dipakai upload, aksi simpan, dan rute penyaji file.
export const DOC_MIME = "application/msword";
export const DOCX_MIME = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
export const DOCUMENT_MIMES: readonly string[] = ["application/pdf", DOC_MIME, DOCX_MIME];

export const isDocumentMime = (mime: string | null | undefined): boolean => !!mime && DOCUMENT_MIMES.includes(mime);

/** Tanda awal file harus cocok dengan jenis yang diakui — `file.type` dari browser tidak bisa dipercaya. */
export function matchesDocumentSignature(mime: string, buffer: Buffer): boolean {
  if (mime === "application/pdf") return buffer.subarray(0, 1024).includes("%PDF-");
  // DOCX = ZIP berisi dokumen Word; ZIP/APK/JAR biasa tidak punya kedua entri ini
  if (mime === DOCX_MIME) return buffer.subarray(0, 4).equals(Buffer.from([0x50, 0x4b, 0x03, 0x04]))
    && buffer.includes("[Content_Types].xml") && buffer.includes("word/");
  if (mime === DOC_MIME) return buffer.subarray(0, 4).equals(Buffer.from([0xd0, 0xcf, 0x11, 0xe0]));
  return false;
}

/** Akhiran nama unduhan mengikuti jenis yang diakui — pengunggah tidak bisa menyamarkannya jadi `.msi`/`.apk`. */
export function documentFileName(name: string, mime: string): string {
  const ext = mime === "application/pdf" ? ".pdf" : mime === DOCX_MIME ? ".docx" : mime === DOC_MIME ? ".doc" : ".bin";
  return name.toLowerCase().endsWith(ext) ? name : `${name}${ext}`;
}

export function documentKindLabel(mime: string | null | undefined): string {
  return mime === "application/pdf" ? "PDF" : mime === DOCX_MIME ? "DOCX" : mime === DOC_MIME ? "DOC" : "File";
}
