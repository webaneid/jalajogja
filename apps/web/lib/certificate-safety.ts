// Pengaman generator PDF (Chromium di server): teks dari luar di-escape, dan halaman hanya boleh
// mengambil gambar logo dari sumber yang wajar — bukan alamat internal server.
export const escapeHtml = (value: string): string =>
  value.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

/** Logo boleh: dari penyimpanan sendiri (MINIO_PUBLIC_URL) atau https ke nama domain biasa. */
export function allowedLogoUrl(raw: string | null, storageUrl = process.env.MINIO_PUBLIC_URL): string | null {
  if (!raw) return null;
  try {
    const url = new URL(raw);
    if (storageUrl && url.origin === new URL(storageUrl).origin) return url.href;
    const host = url.hostname;
    const publicDomain = host.includes(".") && !/^[\d.]+$/.test(host) && !host.startsWith("[")
      && !/(^|\.)(localhost|local|internal)$/i.test(host);
    return url.protocol === "https:" && publicDomain ? url.href : null;
  } catch {
    return null;
  }
}
