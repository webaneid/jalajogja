export type UploadedFile = { token: string; name: string; size: number; mime: string };

export const DOCUMENT_ACCEPT = ".pdf,.doc,.docx";

export async function uploadDocumentFile(slug: string, file: File): Promise<UploadedFile> {
  const body = new FormData();
  body.set("file", file);
  const res = await fetch(`/api/documents/upload?tenant=${slug}`, { method: "POST", body });
  const data = await res.json().catch(() => null);
  if (!res.ok || !data?.token) throw new Error(data?.error ?? "Gagal mengunggah file.");
  return data as UploadedFile;
}
