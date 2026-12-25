// Tempat acara untuk notifikasi. Tautan daring HANYA boleh masuk pesan ke peserta yang sudah dikonfirmasi —
// panggil dengan `confirmed: false` untuk pendaftaran yang masih menunggu.
type EventPlaceInput = { location: string | null; onlineLink: string | null; eventType: string };

export const onlineLinkOf = (event: Pick<EventPlaceInput, "onlineLink" | "eventType">): string | null =>
  event.eventType === "online" || event.eventType === "hybrid" ? event.onlineLink?.trim() || null : null;

export function eventPlace(event: EventPlaceInput, confirmed = true): string {
  const link = confirmed ? onlineLinkOf(event) : null;
  return [event.location?.trim(), link && `Tautan: ${link}`].filter(Boolean).join(" — ") || "-";
}
