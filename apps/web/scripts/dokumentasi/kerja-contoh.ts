// Isi rekaan untuk Surat, Notulensi, Program Kerja, dan Laporan Tahunan.
import { randomUUID } from "crypto";
import { inArray } from "drizzle-orm";
import { createTenantDb, db, members, upsertSetting } from "@jalajogja/db";
import { SLUG } from "./organisasi-contoh";

export const isi = (...baris: string[]) => JSON.stringify({ type: "doc", content: baris.map((text) => ({ type: "paragraph", content: [{ type: "text", text }] })) });

export async function isiKerja() {
  const tenantDb = createTenantDb(SLUG);
  const { db: tdb, schema } = tenantDb;
  const pengurus = await tdb.select().from(schema.officers);
  const orang = new Map((await db.select({ id: members.id, name: members.name }).from(members)
    .where(inArray(members.id, pengurus.map((p) => p.memberId)))).map((m) => [m.name, m.id]));
  const jabatan = (nama: string) => pengurus.find((p) => p.memberId === orang.get(nama))!;
  const [pembuat] = await tdb.select({ id: schema.users.id }).from(schema.users).limit(1);
  const oleh = pembuat!.id;

  // Surat: pengaturan, jenis, template, kontak, dan beberapa surat
  await upsertSetting(tenantDb, "letter_config", "general", {
    paper_size: "A4", margin_top: 20, margin_right: 20, margin_bottom: 20, margin_left: 25, header_gap: 6, footer_gap: 6,
    header_image_url: null, footer_image_url: null, letter_city: "Ponorogo", date_format: "masehi", hijri_offset: 0,
    org_code: "FCN", number_format: "{number}/{type_code}/{org_code}/{month_roman}/{year}", number_padding: 3,
  });
  const [undangan, keputusan] = await tdb.insert(schema.letterTypes).values([
    { name: "Surat Undangan", code: "UND", sortOrder: 1 },
    { name: "Surat Keputusan", code: "SK", sortOrder: 2 },
  ]).returning({ id: schema.letterTypes.id });
  await tdb.insert(schema.letterTemplates).values({
    name: "Undangan Rapat", type: "outgoing", subject: "Undangan Rapat Pengurus",
    body: isi("Dengan hormat,", "Kami mengundang Bapak/Ibu menghadiri rapat pengurus pada Sabtu, 9 Januari 2027, pukul 09.00 WIB di Aula Contoh, Ponorogo.", "Atas kehadirannya kami ucapkan terima kasih."),
  });
  const [dinas, madani] = await tdb.insert(schema.letterContacts).values([
    { name: "Dinas Pendidikan Kabupaten Contoh", title: "Kepala Dinas", organization: "Dinas Pendidikan", phone: "+6281200000701", email: "dinas@contoh.test", addressDetail: "Jl. Contoh No. 10" },
    { name: "Yayasan Contoh Madani", title: "Ketua Yayasan", organization: "Yayasan Contoh Madani", phone: "+6281200000702", email: "yayasan@contoh.test", addressDetail: "Jl. Contoh No. 11" },
  ]).returning({ id: schema.letterContacts.id });
  const keluar = { type: "outgoing" as const, sender: "Forum Contoh Nusantara", createdBy: oleh, signatureLayout: "single-right" as const };
  const masuk = { type: "incoming" as const, recipient: "Forum Contoh Nusantara", createdBy: oleh, status: "received" as const };
  const surat = await tdb.insert(schema.letters).values([
    { ...keluar, letterNumber: "001/UND/FCN/I/2027", typeId: undangan!.id, subject: "Undangan Silaturahmi Nasional", recipient: "Dinas Pendidikan Kabupaten Contoh", contactId: dinas!.id, letterDate: "2027-01-01", status: "draft" as const,
      body: isi("Dengan hormat,", "Kami mengundang Bapak/Ibu menghadiri Silaturahmi Nasional pada Senin, 15 Februari 2027, pukul 08.00 WIB di Aula Contoh, Ponorogo.", "Atas kehadirannya kami ucapkan terima kasih.") },
    { ...keluar, letterNumber: "004/SK/FCN/XII/2026", typeId: keputusan!.id, subject: "Panitia Silaturahmi Nasional", recipient: "Panitia Silaturahmi Nasional", letterDate: "2026-12-20", status: "sent" as const, body: isi("Menetapkan susunan panitia Silaturahmi Nasional 2027.") },
    { ...masuk, letterNumber: "421/015/XII/2026", agendaNumber: "001", subject: "Permohonan Narasumber Kelas Usaha", sender: "Dinas Pendidikan Kabupaten Contoh", contactId: dinas!.id, letterDate: "2026-12-28", receivedDate: "2026-12-30", body: "Meminta satu narasumber untuk kelas usaha siswa pada Februari 2027." },
    ...[["003/UND/FCN/X/2026", "Undangan Kelas Usaha", "2026-10-02"], ["002/UND/FCN/VII/2026", "Undangan Penyerahan Beasiswa", "2026-07-10"], ["001/UND/FCN/IV/2026", "Undangan Silaturahmi Syawal", "2026-04-01"]]
      .map(([letterNumber, subject, letterDate]) => ({ ...keluar, typeId: undangan!.id, letterNumber, subject: subject!, letterDate: letterDate!, recipient: "Yayasan Contoh Madani", contactId: madani!.id, status: "sent" as const })),
    ...[["118/YCM/IX/2026", "002", "Permohonan Kerja Sama", "2026-09-14"], ["097/YCM/VI/2026", "003", "Undangan Wisuda Santri", "2026-06-05"]]
      .map(([letterNumber, agendaNumber, subject, letterDate]) => ({ ...masuk, letterNumber, agendaNumber, subject: subject!, letterDate: letterDate!, receivedDate: letterDate!, sender: "Yayasan Contoh Madani", contactId: madani!.id })),
  ]).returning({ id: schema.letters.id });
  await tdb.insert(schema.letterNumberSequences).values({ year: 2027, type: "outgoing", lastNumber: 1 });
  await tdb.insert(schema.letterSignatures).values({
    letterId: surat[0]!.id, officerId: jabatan("Abdullah Hakim").id, signingToken: randomUUID(), signingTokenExpiresAt: new Date(Date.now() + 30 * 86_400_000),
  });

  // Program kerja: satu disahkan (sudah ada pelaksanaan), satu diajukan
  const divisi = jabatan("Yusuf Ramadhan").divisionId, masa = jabatan("Yusuf Ramadhan").termId!;
  const program = await tdb.insert(schema.workPrograms).values([
    { termId: masa, divisionId: divisi, program: 2, year: 2026, title: "Kelas Usaha Anggota", priority: "tinggi", objective: "Membantu anggota memulai dan mengembangkan usaha.", audience: "Anggota yang baru memulai usaha", target: "Hadir minimal 30 anggota tiap kelas", startMonth: "2026-09", endMonth: "2026-12", frequency: 2, location: "Aula Contoh", picOfficerId: jabatan("Yusuf Ramadhan").id, budget: { kas: 3000000 }, status: "approved", createdBy: oleh },
    { termId: masa, divisionId: divisi, program: 1, year: 2027, title: "Silaturahmi Nasional", priority: "tinggi", objective: "Mempertemukan anggota dari seluruh daerah.", audience: "Seluruh anggota", target: "Hadir minimal 150 anggota", startMonth: "2027-02", endMonth: "2027-02", frequency: 1, location: "Aula Contoh", picText: "Panitia Silaturahmi", budget: { kas: 10000000 }, status: "submitted", createdBy: oleh },
  ]).returning({ id: schema.workPrograms.id });
  await tdb.insert(schema.workProgramLogs).values([
    { programId: program[0]!.id, action: "submit", actorId: oleh, actorName: "Yusuf Ramadhan", createdAt: new Date("2026-08-01T02:00:00Z") },
    { programId: program[0]!.id, action: "approve", actorId: oleh, actorName: "Abdullah Hakim", createdAt: new Date("2026-08-03T02:00:00Z") },
    { programId: program[1]!.id, action: "submit", actorId: oleh, actorName: "Yusuf Ramadhan", createdAt: new Date("2026-12-30T02:00:00Z") },
  ]);

  // Kegiatan 2026 (isi Laporan Tahunan) dan satu notulen
  const giat = { kind: "kegiatan" as const, createdBy: oleh, location: "Aula Contoh", audience: "Anggota" };
  await tdb.insert(schema.activities).values([
    { ...giat, program: 1, title: "Silaturahmi Syawal", startDate: "2026-04-12", participants: 120, result: isi("Anggota dari sebelas daerah hadir dan saling mengenal.") },
    { ...giat, program: 2, title: "Kelas Usaha Angkatan Pertama", startDate: "2026-10-10", participants: 34, result: isi("Tiga puluh empat anggota menyusun rencana usahanya."), detail: { field: "Kewirausahaan" }, workProgramId: program[0]!.id, outcome: "tercapai", budgetActual: { kas: 1400000 } },
    { ...giat, program: 3, title: "Beasiswa Putra-Putri Anggota", startDate: "2026-07-20", participants: 12, audience: "Putra-putri anggota", result: isi("Dua belas pelajar menerima beasiswa."), detail: { aidForm: "Beasiswa", funding: "Donasi anggota" } },
  ]);
  const hadir = (nama: string, note: string) => ({ kind: "member" as const, id: orang.get(nama)!, name: nama, note, status: "hadir" as const });
  const [notulen] = await tdb.insert(schema.meetingMinutes).values({
    title: "Rapat Persiapan Silaturahmi Nasional", meetingType: "Rapat Pengurus", meetingDate: "2026-12-19", startTime: "09:00", endTime: "11:00", location: "Sekretariat Forum",
    leaderOfficerId: jabatan("Abdullah Hakim").id, leaderName: "Abdullah Hakim", leaderPosition: "Ketua Umum", notulisName: "Siti Rahmawati",
    notulisUserId: jabatan("Siti Rahmawati").userId,
    attendees: [hadir("Abdullah Hakim", "Ketua Umum"), hadir("Siti Rahmawati", "Sekretaris"), hadir("Fauzan Azhari", "Bendahara")],
    agendas: [{ title: "Tempat dan tanggal acara", discussion: isi("Panitia menawarkan dua tempat. Aula Contoh dinilai paling mudah dijangkau."), decisions: isi("Acara diadakan pada 15 Februari 2027 di Aula Contoh."), tasks: [{ task: "Memesan Aula Contoh", pic: "Siti Rahmawati", due: "2027-01-10" }] }],
  }).returning({ id: schema.meetingMinutes.id });
  const [laporan] = await tdb.insert(schema.annualReports).values({ year: 2026, periodStart: "2026-01-01", periodEnd: "2026-12-31", createdBy: oleh }).returning({ id: schema.annualReports.id });
  return { laporan: laporan!.id, surat: surat.map((s) => s.id), program: program.map((p) => p.id), notulen: notulen!.id };
}
export default isiKerja;
