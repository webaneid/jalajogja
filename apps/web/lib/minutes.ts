// Aturan isian notulensi (docs/rencana-notulensi.md § 5). Aman dipakai di client.
import type { MinutesAgenda, MinutesAttendee, Attendance } from "@jalajogja/db";
import { MAX_PHOTOS, MEETING_TYPES, isUuid } from "@/lib/activities";
import { safeHref } from "@/lib/safe-url";
import { isRichDoc } from "@/lib/rich-text";

export const ATTENDANCE_OPTIONS: { value: Attendance; label: string }[] = [
  { value: "hadir", label: "Hadir" }, { value: "izin", label: "Izin" }, { value: "absen", label: "Tidak hadir" },
];

export type MinutesInput = {
  title: string; meetingType: string; meetingDate: string; startTime: string; endTime: string;
  location: string; audience: string; leaderOfficerId: string;
  attendees: MinutesAttendee[]; agendas: MinutesAgenda[];
  nextMeeting: string; story: string; photoIds: string[]; docUrl: string;
};

export const EMPTY_AGENDA: MinutesAgenda = { title: "", discussion: "", decisions: "", tasks: [] };

const line = (v: unknown, max: number) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, max) : "");
const block = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");
const list = (v: unknown): Record<string, unknown>[] =>
  Array.isArray(v) ? v.filter((x): x is Record<string, unknown> => !!x && typeof x === "object") : [];

function validDate(v: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(v)) return false;
  const d = new Date(`${v}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === v && v >= "1990-01-01" && v <= "2100-12-31";
}
const time = (v: unknown) => (typeof v === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(v) ? v : "");

/** Periksa isian dari client. Nama peserta/pimpinan TIDAK dipercaya di sini — diambil ulang di server. */
export function parseMinutes(input: MinutesInput) {
  const fail = (error: string) => ({ ok: false as const, error });
  if (!input || typeof input !== "object") return fail("Isian tidak valid.");
  const title = line(input.title, 200);
  if (!title) return fail("Judul rapat wajib diisi.");
  if (!MEETING_TYPES.includes(input.meetingType)) return fail("Pilih jenis rapat.");
  const meetingDate = String(input.meetingDate ?? "");
  if (!validDate(meetingDate)) return fail("Tanggal rapat wajib diisi.");
  if (!isUuid(input.leaderOfficerId)) return fail("Pilih pimpinan rapat.");

  const seen = new Set<string>();
  const attendees = list(input.attendees).flatMap((a) => {
    const kind: MinutesAttendee["kind"] | null = a.kind === "member" || a.kind === "contact" ? a.kind : null;
    const status = ATTENDANCE_OPTIONS.find((o) => o.value === a.status)?.value ?? "hadir";
    if (!kind || !isUuid(a.id) || seen.has(a.id)) return [];
    seen.add(a.id);
    return [{ kind, id: a.id, status }];
  }).slice(0, 500);
  if (!attendees.length) return fail("Daftar hadir masih kosong.");

  const agendas: MinutesAgenda[] = list(input.agendas).slice(0, 30).map((a) => ({
    title: line(a.title, 200),
    discussion: block(a.discussion, 10_000),
    decisions: block(a.decisions, 5_000),
    tasks: list(a.tasks).slice(0, 30).map((t) => ({
      task: line(t.task, 300), pic: line(t.pic, 150), due: validDate(String(t.due ?? "")) ? String(t.due) : "",
    })).filter((t) => t.task),
  })).filter((a) => a.title || a.discussion || a.decisions || a.tasks.length);
  if (!agendas.length) return fail("Isi minimal satu agenda.");
  if (agendas.some((a) => !a.title)) return fail("Setiap agenda wajib punya judul.");

  // Cerita hanya teks biasa: dokumen editor mentah tidak boleh menyusup ke PDF laporan
  if (isRichDoc(block(input.story, 5_000))) return fail("Cerita harus berupa teks biasa.");

  const docRaw = String(input.docUrl ?? "").trim();
  const docUrl = docRaw ? safeHref(docRaw.slice(0, 500)) : null;
  if (docRaw && !docUrl) return fail("Tautan dokumentasi tidak valid.");

  return {
    ok: true as const,
    leaderOfficerId: input.leaderOfficerId,
    attendees,
    values: {
      title, meetingType: input.meetingType, meetingDate,
      startTime: time(input.startTime) || null, endTime: time(input.endTime) || null,
      location: line(input.location, 200) || null,
      audience: line(input.audience, 300) || null,
      agendas,
      nextMeeting: line(input.nextMeeting, 300) || null,
      story: block(input.story, 5_000) || null,
      photoIds: Array.isArray(input.photoIds) ? [...new Set(input.photoIds.filter(isUuid))].slice(0, MAX_PHOTOS) : [],
      docUrl,
    },
  };
}

/** Kolom "Hasil Rapat" di Laporan Tahunan: semua keputusan, bernomor, teks biasa. */
export function decisionsText(agendas: MinutesAgenda[]) {
  return agendas.flatMap((a) => a.decisions.split("\n").map((d) => d.replace(/^\s*(?:[-*•]|\d+[.)])\s*/, "").trim()))
    .filter(Boolean).map((d, i) => `${i + 1}. ${d}`).join("\n");
}
