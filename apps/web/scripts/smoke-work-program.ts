/**
 * Program Kerja (ADR-0013, ADR-0014): divisi lain tidak bisa melihat atau mengubah. DB LOKAL saja; membuat lalu menghapus
 * tenant "smokeproker".
 * bun run --preload ./scripts/stub-server-only.ts scripts/smoke-work-program.ts
 */
import { eq, sql } from "drizzle-orm";
import { db, createTenantDb, createTenantSchemaInDb, members, tenants } from "@jalajogja/db";
import { createTerm } from "@/lib/officer-term.server";
import { canApproveProgram, hasProgramAccess, isMyTurn, mayPlaceInDivision, programScope } from "@/lib/work-program-access.server";
import { deleteProgram, formOptions, getProgram, listPrograms, saveProgram, visibleTerms } from "@/lib/work-program-data.server";
import type { WorkProgramInput } from "@/lib/work-program";
import { moveProgram, programBadge } from "@/lib/work-program-flow.server";
import {
  changeAttachments, deleteRealization, getRealization, listRealizations, saveRealization, verifyRealization,
} from "@/lib/work-realization.server";
import {
  addEvaluation, deleteEvaluation, evaluationRows, linkableActivities, linkActivity, listEvaluations, setProgramState, unlinkActivity,
} from "@/lib/work-evaluation.server";
import { programState } from "@/lib/work-program";
import { matchProgram } from "@/lib/work-program-filter";
import { buildWorkProgramHtml } from "@/lib/work-program-html";
import { cleanRich } from "@/lib/rich-text";
import { descendantsOf, treeOrder } from "@/lib/division-tree";

if (!/localhost|127\.0\.0\.1/.test(process.env.DATABASE_URL ?? "")) throw new Error("Hanya untuk DB lokal.");
const SLUG = "smokeproker";
let ok = 0, fail = 0;
const check = (name: string, cond: boolean) => { cond ? ok++ : fail++; console.log(`${cond ? "  ok " : "GAGAL"} ${name}`); };

const memberIds: string[] = [];
try {
  await db.insert(tenants).values({ slug: SLUG, name: "Smoke Proker" });
  await createTenantSchemaInDb(db, SLUG);
  const tc = createTenantDb(SLUG);
  const { db: tdb, schema } = tc;
  for (const name of ["Humas", "Dana", "Harian"]) {
    const [m] = await db.insert(members).values({ name: `Smoke ${name}` }).returning({ id: members.id });
    memberIds.push(m!.id);
  }
  const [humasMember, danaMember, harianMember] = memberIds as [string, string, string];

  const termId = await createTerm(tc, { name: "A", startDate: "2026-01-01", endDate: "2029-12-31" });
  await tdb.update(schema.officerTerms).set({ status: "active" }).where(eq(schema.officerTerms.id, termId));
  const division = async (name: string) =>
    (await tdb.insert(schema.divisions).values({ termId, name }).returning({ id: schema.divisions.id }))[0]!.id;
  const humas = await division("Humas");
  const dana = await division("Dana");
  const officer = async (memberId: string, divisionId: string | null) =>
    (await tdb.insert(schema.officers).values({ termId, memberId, divisionId, position: "Staf", periodStart: "2026-01-01" })
      .returning({ id: schema.officers.id }))[0]!.id;
  const humasOfficer = await officer(humasMember, humas);
  const danaOfficer = await officer(danaMember, dana);
  await officer(harianMember, null);

  const who = (role: string, memberId: string | null) => programScope(tc, { role, memberId });
  const [u] = await tdb.insert(schema.users).values({ betterAuthUserId: await authUser(), role: "owner" }).returning({ id: schema.users.id });
  const userId = u!.id;

  const humasScope = await who("divisi", humasMember);
  const danaScope = await who("custom", danaMember);
  const harianScope = await who("divisi", harianMember);
  const ketua = await who("ketua", null);
  const sekretaris = await who("sekretaris", null);
  const bendahara = await who("bendahara", null);
  const outsider = await who("custom", null);

  const input = (divisionId: string, pic: string, title: string): WorkProgramInput => ({
    termId, divisionId, program: 1, year: 2027, title, priority: "sedang", background: "", objective: "Tujuan",
    audience: "Anggota", target: "50 hadir", steps: "", startMonth: "2027-02", endMonth: "2027-03", timeNote: "",
    frequency: "2", location: "", picOfficerId: pic, picText: "", budget: { kas: "1.500.000" }, risks: "", notes: "",
  });

  const mine = await saveProgram(tc, humasScope, userId, null, input(humas, humasOfficer, "Silaturahim"));
  check("divisi menyimpan programnya", mine.success);
  const id = mine.success ? mine.id : "";
  const theirs = await saveProgram(tc, danaScope, userId, null, input(dana, danaOfficer, "Galang dana"));
  check("divisi lain menyimpan programnya", theirs.success);
  const theirsId = theirs.success ? theirs.id : "";

  check("divisi hanya melihat miliknya", (await listPrograms(tc, humasScope, termId)).map((r) => r.title).join() === "Silaturahim");
  check("detail divisi lain: tidak ditemukan", (await getProgram(tc, humasScope, theirsId)) === null);
  check("ubah program divisi lain ditolak", !(await saveProgram(tc, humasScope, userId, theirsId, input(humas, humasOfficer, "X"))).success);
  check("hapus program divisi lain ditolak", !(await deleteProgram(tc, humasScope, theirsId)).success);
  check("tambah atas nama divisi lain ditolak", !(await saveProgram(tc, humasScope, userId, null, input(dana, danaOfficer, "X"))).success);
  check("memindahkan programnya ke divisi lain ditolak", !(await saveProgram(tc, humasScope, userId, id, input(dana, danaOfficer, "X"))).success);
  check("penanggung jawab dari divisi lain ditolak", !(await saveProgram(tc, humasScope, userId, id, input(humas, danaOfficer, "X"))).success);
  check("pilihan formulir hanya divisinya", (await formOptions(tc, humasScope, termId)).map((d) => d.name).join() === "Humas");
  check("Pengurus Harian hanya melihat miliknya", (await listPrograms(tc, harianScope, termId)).length === 0
    && (await getProgram(tc, harianScope, id)) === null);

  for (const [name, s] of [["ketua", ketua], ["sekretaris", sekretaris], ["bendahara", bendahara]] as const) {
    check(`${name} melihat semua`, (await listPrograms(tc, s, termId)).length === 2);
  }
  check("bendahara tidak bisa mengubah program divisi", !(await saveProgram(tc, bendahara, userId, id, input(humas, humasOfficer, "X"))).success
    && !(await deleteProgram(tc, bendahara, id)).success);
  check("sekretaris bisa mengubah", (await saveProgram(tc, sekretaris, userId, id, input(humas, humasOfficer, "Silaturahim"))).success);
  check("tanpa jabatan dan bukan pimpinan: tidak punya akses", !hasProgramAccess(outsider)
    && (await listPrograms(tc, outsider, termId)).length === 0 && (await getProgram(tc, outsider, id)) === null
    && !(await saveProgram(tc, outsider, userId, null, input(humas, "", "X"))).success);

  const saved = await getProgram(tc, humasScope, id);
  check("anggaran tersimpan sebagai angka", saved?.budget.kas === 1500000);
  check("tahun di luar periode ditolak", !(await saveProgram(tc, humasScope, userId, id, { ...input(humas, humasOfficer, "X"), year: 2035 })).success);
  check("bulan di luar tahun ditolak", !(await saveProgram(tc, humasScope, userId, id, { ...input(humas, humasOfficer, "X"), startMonth: "2028-01", endMonth: "2028-02" })).success);
  check("tanpa Program Pokok ditolak", !(await saveProgram(tc, humasScope, userId, id, { ...input(humas, humasOfficer, "X"), program: null })).success);

  const staff = { role: "custom", memberId: humasMember };
  check("pengelola susunan non-pimpinan tidak bisa menempatkan diri sendiri", !mayPlaceInDivision(staff, humasMember, false));
  check("... atau pemilik akun dashboard", !mayPlaceInDivision(staff, danaMember, true));
  check("... tetapi bisa orang tanpa akun; sekretaris bisa siapa saja", mayPlaceInDivision(staff, danaMember, false)
    && mayPlaceInDivision({ role: "sekretaris", memberId: null }, danaMember, true));
  const dirty = JSON.stringify({ type: "doc", content: [{ type: "paragraph", content: [
    { type: "text", text: "a", marks: [{ type: "link", attrs: { href: "javascript:alert(1)" } }] },
    { type: "text", text: "b", marks: [{ type: "link", attrs: { href: "https://contoh.id", class: "fixed inset-0" } },
      { type: "textStyle", attrs: { color: "red;position:fixed" } }] },
  ] }] });
  const clean = cleanRich(dirty)!;
  check("isian editor: tautan skrip, class, dan CSS selipan dibuang", !/javascript|fixed/.test(clean) && clean.includes("https://contoh.id"));
  await tdb.update(schema.officers).set({ isActive: false }).where(eq(schema.officers.id, danaOfficer));
  check("penanggung jawab nonaktif ditolak", !(await saveProgram(tc, ketua, userId, null, input(dana, danaOfficer, "Y"))).success);
  await tdb.update(schema.officers).set({ isActive: true }).where(eq(schema.officers.id, danaOfficer));

  // ── Alur pengesahan ──
  const owner = await who("owner", null);
  const actor = { id: userId, name: "Smoke" };
  const move = (s: typeof ketua, ids: string[], action: "submit" | "approve" | "return" | "reopen", note = "") =>
    moveProgram(tc, s, actor, ids, action, note);
  const status = async (pid: string) => (await getProgram(tc, ketua, pid))?.status;

  check("divisi lain tidak bisa mengajukan", !(await move(danaScope, [id], "submit")).success);
  check("campur program sendiri + divisi lain: tidak ada yang berubah", !(await move(humasScope, [id, theirsId], "submit")).success
    && (await status(id)) === "draft");
  check("belum diajukan tidak bisa disahkan", !(await move(ketua, [id], "approve")).success);
  check("divisi mengajukan programnya", (await move(humasScope, [id], "submit")).success && (await status(id)) === "submitted");
  check("angka menu ketua: 1 menunggu", (await programBadge(tc, ketua)) === 1);
  for (const [name, s] of [["divisi", humasScope], ["sekretaris", sekretaris], ["bendahara", bendahara]] as const) {
    check(`${name} tidak bisa mengesahkan`, !(await move(s, [id], "approve")).success);
  }
  check("kembalikan tanpa alasan ditolak", !(await move(ketua, [id], "return", "  ")).success);
  check("ketua mengembalikan", (await move(ketua, [id], "return", "Lengkapi target")).success && (await status(id)) === "draft");
  check("angka menu divisi: 1 dikembalikan", (await programBadge(tc, humasScope)) === 1 && (await programBadge(tc, danaScope)) === 0);
  await move(humasScope, [id], "submit");
  check("owner mengesahkan", (await move(owner, [id], "approve")).success && (await status(id)) === "approved");
  check("sekretaris tidak bisa membuka revisi", !(await move(sekretaris, [id], "reopen", "x")).success);
  check("ketua membuka revisi", (await move(ketua, [id], "reopen", "Ubah jadwal")).success && (await status(id)) === "draft");
  check("angka menu divisi: dibuka revisi ikut dihitung", (await programBadge(tc, humasScope)) === 1);
  const history = (await getProgram(tc, humasScope, id))?.logs ?? [];
  check("riwayat lengkap", history.map((l) => l.action).join() === "reopen,approve,submit,return,submit");
  // ── Pelaksanaan ──
  const report = {
    title: "Temu 1", startDate: "", endDate: "", location: "", audience: "", participants: "25", result: "Berjalan",
    story: "", detail: {}, photoIds: [], outcome: "tercapai", obstacles: "", budgetActual: { kas: "500.000" }, postIds: [],
  };
  const termStart = (await getProgram(tc, ketua, id))!.term.startDate;
  report.startDate = termStart;
  const save = (s: typeof ketua, aid: string | null, over: Partial<typeof report> = {}, pid = id) =>
    saveRealization(tc, s, userId, pid, aid, { ...report, ...over });
  check("draf belum bisa dilaporkan", !(await save(humasScope, null)).success);
  await move(humasScope, [id], "submit");
  await move(ketua, [id], "approve");
  check("divisi lain tidak bisa melapor", !(await save(danaScope, null)).success);
  check("jumlah hadir wajib", !(await save(humasScope, null, { participants: "" })).success);
  check("kesesuaian target wajib", !(await save(humasScope, null, { outcome: "x" })).success);
  check("tanggal di luar periode ditolak", !(await save(humasScope, null, { startDate: "1990-01-02", endDate: "" })).success);
  const reported = await save(humasScope, null, { photoIds: [crypto.randomUUID()] as never[], postIds: [crypto.randomUUID()] as never[] });
  check("divisi melaporkan program yang disahkan", reported.success);
  const aid = reported.success ? reported.id : "";
  const row = (await listRealizations(tc, id))[0];
  check("foto dan berita asing dibuang, anggaran tersimpan",
    row?.photoIds.length === 0 && row?.postIds.length === 0 && row?.budgetActual.kas === 500000);
  check("divisi lain tidak bisa melihat", (await getRealization(tc, danaScope, id, aid)) === null);
  check("kegiatan tidak bisa dibuka lewat program lain", (await getRealization(tc, ketua, theirsId, aid)) === null);
  check("divisi tidak bisa memverifikasi sendiri", !(await verifyRealization(tc, humasScope, "x", id, aid, true)).success);
  check("sekretaris memverifikasi", (await verifyRealization(tc, sekretaris, "Sek", id, aid, true)).success);
  check("diubah → verifikasi gugur", (await save(humasScope, aid, { title: "Temu 1 rev" })).success
    && !(await getRealization(tc, humasScope, id, aid))?.activity.verifiedAt);
  const file = { id: crypto.randomUUID(), key: "uji", name: "a.pdf", size: 1, mime: "application/pdf" };
  check("divisi lain tidak bisa menempel berkas", !(await changeAttachments(tc, danaScope, id, aid, { add: file })).success);
  check("berkas ditambah lalu dilepas", (await changeAttachments(tc, humasScope, id, aid, { add: file })).success
    && (await changeAttachments(tc, humasScope, id, aid, { remove: file.id })).success);
  const extraReport = await save(humasScope, null, { title: "Temu 2" });
  check("divisi menghapus laporannya sendiri", extraReport.success && (await deleteRealization(tc, humasScope, id, extraReport.id)).success);
  // ── Evaluasi, tunda/batalkan, tautan kegiatan (program masih Disahkan) ──
  const note = { meetingDate: termStart, note: "Perlu tambah publikasi", followUp: "Buat poster" };
  check("divisi lain tidak bisa mencatat evaluasi", !(await addEvaluation(tc, danaScope, actor, id, note)).success);
  check("catatan kosong ditolak", !(await addEvaluation(tc, humasScope, actor, id, { ...note, note: " " })).success);
  check("tanggal rapat salah ditolak", !(await addEvaluation(tc, humasScope, actor, id, { ...note, meetingDate: "2026-02-31" })).success);
  check("divisi mencatat evaluasi", (await addEvaluation(tc, humasScope, actor, id, note)).success);
  const noteId = (await listEvaluations(tc, id))[0]!.id;
  check("divisi lain tidak bisa menghapus catatan", !(await deleteEvaluation(tc, danaScope, userId, id, noteId)).success);
  check("bukan penulis (bukan pimpinan) tidak bisa menghapus", !(await deleteEvaluation(tc, humasScope, crypto.randomUUID(), id, noteId)).success);
  check("catatan tidak bisa dihapus lewat program lain", !(await deleteEvaluation(tc, ketua, userId, theirsId, noteId)).success);

  for (const [name, s] of [["divisi", humasScope], ["sekretaris", sekretaris], ["bendahara", bendahara]] as const) {
    check(`${name} tidak bisa menunda`, !(await setProgramState(tc, s, actor, id, "postpone", "x")).success);
  }
  check("batalkan tanpa alasan ditolak", !(await setProgramState(tc, ketua, actor, id, "cancel", "")).success);
  check("ketua membatalkan", (await setProgramState(tc, ketua, actor, id, "cancel", "Dana kurang")).success);
  check("dibatalkan: tidak bisa lapor baru", !(await save(humasScope, null, { title: "Temu 3" })).success);
  const [late] = await tdb.insert(schema.activities).values({
    kind: "kegiatan", program: (await getProgram(tc, ketua, id))!.program, title: "Kegiatan susulan", startDate: termStart,
  }).returning({ id: schema.activities.id });
  check("dibatalkan: tidak bisa menautkan", !(await linkActivity(tc, sekretaris, id, late!.id)).success);
  check("ketua melanjutkan", (await setProgramState(tc, owner, actor, id, "resume", "")).success);
  check("alur pengesahan tidak menerima tindakan tunda", !(await move(ketua, [id], "postpone" as never, "x")).success);

  const [loose] = await tdb.insert(schema.activities).values({
    kind: "kegiatan", program: (await getProgram(tc, ketua, id))!.program, title: "Kegiatan lama", startDate: termStart,
  }).returning({ id: schema.activities.id });
  check("divisi tidak bisa menautkan", (await linkableActivities(tc, humasScope, id)).length === 0
    && !(await linkActivity(tc, humasScope, id, loose!.id)).success);
  check("sekretaris menautkan kegiatan lama", (await linkActivity(tc, sekretaris, id, loose!.id)).success);
  check("kegiatan tertaut tidak bisa ditautkan lagi", !(await linkActivity(tc, sekretaris, theirsId, loose!.id)).success);
  check("divisi tidak bisa melepas tautan", !(await unlinkActivity(tc, humasScope, id, loose!.id)).success);
  await changeAttachments(tc, humasScope, id, loose!.id, { add: file });
  check("ada berkas: tautan tidak bisa dilepas", !(await unlinkActivity(tc, sekretaris, id, loose!.id)).success);
  await changeAttachments(tc, humasScope, id, loose!.id, { remove: file.id });
  check("tautan dilepas", (await unlinkActivity(tc, sekretaris, id, loose!.id)).success
    && !(await getRealization(tc, ketua, id, loose!.id)));

  const rekap = await evaluationRows(tc, humasScope, (await getProgram(tc, ketua, id))!.termId);
  check("rekap divisi hanya miliknya", rekap.length > 0 && rekap.every((r) => r.id !== theirsId));
  const summary = rekap.find((r) => r.id === id)!;
  check("rekap: terlaksana, realisasi, catatan", summary.done === 1 && summary.spent === 500000 && summary.lastNote?.note === note.note);

  // ── Keadaan, saringan, cetak ──
  const base = { status: "approved", stateOverride: null, startMonth: "2026-03", endMonth: "2026-05", frequency: 2, done: 0 };
  check("keadaan", programState(base, "2026-01") === "terjadwal" && programState(base, "2026-04") === "bulan_ini"
    && programState({ ...base, done: 1 }, "2026-04") === "berjalan" && programState(base, "2026-06") === "lewat"
    && programState({ ...base, done: 2 }, "2026-06") === "selesai" && programState({ ...base, stateOverride: "ditunda" }, "2026-06") === "ditunda"
    && programState({ ...base, status: "draft" }, "2026-04") === null);
  const item = { ...base, divisionName: "A", program: 1 };
  check("saringan bulan/tahun", matchProgram(item, { month: "2026-04" }) && !matchProgram(item, { month: "2026-06" })
    && matchProgram(item, { year: "2026" }) && !matchProgram(item, { year: "2027" }));
  const html = buildWorkProgramHtml({ kind: "evaluasi", orgName: "<img src=x>", termName: "T", filterText: "<script>", fonts: { heading: "Inter", body: "Inter" },
    rows: [{ ...summary, title: "<b onload=1>", lastNote: { date: "2026-12-01", note: "<script>y</script>", followUp: null } }] });
  check("PDF: isian di-escape", !/<script|<img|<b onload/i.test(html));

  await move(ketua, [id], "reopen", "Ubah");
  check("pernah disahkan: tidak bisa dihapus", !(await deleteProgram(tc, humasScope, id)).success
    && !(await deleteProgram(tc, ketua, id)).success);
  check("divisi lain tidak bisa menghapus laporan", !(await deleteRealization(tc, danaScope, id, aid)).success);
  await move(humasScope, [id], "submit");

  check("yang sudah diajukan tidak bisa diubah/dihapus", !(await saveProgram(tc, ketua, userId, id, input(humas, humasOfficer, "X"))).success
    && !(await deleteProgram(tc, ketua, id)).success);

  // ── Hierarki (ADR-0014): Ketua Umum → Ketua 1 → Humas, Ketua Umum → Ketua 2 → Dana ──
  {
    const top = await division("Ketua Umum"), k1 = await division("Ketua 1"), k2 = await division("Ketua 2");
    const parent = (child: string, of: string | null) => tdb.update(schema.divisions).set({ parentId: of }).where(eq(schema.divisions.id, child));
    const person = async (name: string, divisionId: string) => {
      const [m] = await db.insert(members).values({ name: `Smoke ${name}` }).returning({ id: members.id });
      memberIds.push(m!.id);
      return { member: m!.id, officer: await officer(m!.id, divisionId) };
    };
    const ku = await person("KU", top), one = await person("K1", k1), two = await person("K2", k2);
    for (const [c, p] of [[k1, top], [k2, top], [humas, k1], [dana, k2]] as const) await parent(c, p);

    const umum = await who("ketua", ku.member), satu = await who("ketua", one.member), dua = await who("ketua", two.member);
    check("Ketua Umum memutuskan semua; Ketua 1/2 tidak", umum.approveAll && !satu.approveAll && !dua.approveAll);
    check("Ketua 2 tetap melihat, tidak bisa mengesahkan bawahan Ketua 1",
      !!(await getProgram(tc, dua, id)) && (await getProgram(tc, dua, id))!.canDecide === false
      && !(await move(dua, [id], "approve")).success && !(await move(dua, [id], "return", "x")).success);
    check("Ketua 1 melihat tombol untuk bawahannya saja",
      (await getProgram(tc, satu, id))!.canDecide && !(await getProgram(tc, satu, theirsId))!.canDecide);
    check("nama atasan tampil", (await getProgram(tc, satu, id))!.superiorName === "Ketua 1");
    check("aksi masal campuran ditolak seluruhnya", !(await move(satu, [id, theirsId], "approve")).success
      && (await getProgram(tc, umum, id))!.status === "submitted");
    check("angka menu: Ketua 1 satu, Ketua 2 nol, Ketua Umum nol (hanya cadangan)",
      (await programBadge(tc, satu)) === 1 && (await programBadge(tc, dua)) === 0 && (await programBadge(tc, umum)) === 0);
    const owner = await who("owner", null);
    check("Owner mewakili semua", (await programBadge(tc, owner)) === 1 && isMyTurn(owner, termId, humas) && !isMyTurn(umum, termId, humas)
      && canApproveProgram(umum, termId, humas));
    const bawahan = await who("divisi", one.member);
    check("atasan berperan 'Ikut Divisi' juga bisa melihat dan mengesahkan",
      (await listPrograms(tc, bawahan, termId)).map((r) => r.title).join() === "Silaturahim");
    check("Ketua 2 tidak bisa menunda bawahan Ketua 1", !(await setProgramState(tc, dua, actor, id, "postpone", "x")).success);
    check("Ketua 1 mengesahkan bawahannya", (await move(satu, [id], "approve")).success);
    check("... lalu bisa menunda dan melanjutkan", (await setProgramState(tc, satu, actor, id, "postpone", "x")).success
      && (await setProgramState(tc, satu, actor, id, "resume", "")).success);
    check("... membuka revisi", (await move(satu, [id], "reopen", "ubah")).success);
    await move(humasScope, [id], "submit");
    await tdb.update(schema.divisions).set({ isActive: false }).where(eq(schema.divisions.id, k1));
    check("divisi Ketua 1 dinonaktifkan: tidak berubah jadi Ketua Umum", !(await who("ketua", one.member)).approveAll);
    await tdb.update(schema.divisions).set({ isActive: true }).where(eq(schema.divisions.id, k1));
    check("Ketua yang jabatannya dicopot atau staf tanpa jabatan: bukan Ketua Umum", !(await who("ketua", null)).approveAll);
    await tdb.update(schema.officers).set({ isActive: false }).where(eq(schema.officers.id, two.officer));
    const copot = await who("ketua", two.member);
    check("Ketua 2 dinonaktifkan: tidak bisa memutuskan apa pun", !copot.approveAll && !copot.below.length
      && !(await move(copot, [id], "approve")).success);
    await officer(two.member, null);
    check("Ketua di Pengurus Harian: Ketua Umum", (await who("ketua", two.member)).approveAll);
    await officer(one.member, humas);
    check("menjabat di induk dan anaknya: hak atas anak tetap ada", (await who("divisi", one.member)).below.includes(humas));
    const loop = [{ id: "a", parentId: "b" }, { id: "b", parentId: "a" }];
    check("data melingkar tidak menggantung", descendantsOf(loop, ["a"]).join() === "b" && treeOrder(loop).length === 2);
    for (const d of [k1, k2, humas, dana]) await parent(d, null);
    check("tanpa induk: perilaku lama (semua Ketua memutuskan)", (await who("ketua", one.member)).approveAll);
  }

  await tdb.update(schema.divisions).set({ isActive: false }).where(eq(schema.divisions.id, dana));
  check("divisi dinonaktifkan: akses hilang", !hasProgramAccess(await who("divisi", danaMember)));
  await tdb.update(schema.officerTerms).set({ status: "closed" }).where(eq(schema.officerTerms.id, termId));
  const after = await who("divisi", humasMember);
  check("periode selesai: divisi tidak bisa membuka", !hasProgramAccess(after) && (await getProgram(tc, after, id)) === null
    && (await visibleTerms(tc, after)).length === 0);
  check("periode selesai: ketua hanya membaca", (await getProgram(tc, ketua, theirsId))?.editable === false
    && !(await deleteProgram(tc, ketua, theirsId)).success);
  check("periode selesai: tidak bisa diajukan", !(await move(ketua, [theirsId], "submit")).success);
} finally {
  await db.execute(sql.raw(`DROP SCHEMA IF EXISTS "tenant_${SLUG}" CASCADE`));
  await db.delete(tenants).where(eq(tenants.slug, SLUG));
  for (const id of memberIds) await db.delete(members).where(eq(members.id, id));
  await db.execute(sql`DELETE FROM public."user" WHERE id LIKE 'smokeproker-%'`);
}

async function authUser() {
  const id = `smokeproker-${crypto.randomUUID()}`;
  await db.execute(sql`INSERT INTO public."user" (id, name, email, email_verified, created_at, updated_at)
    VALUES (${id}, 'Smoke', ${`${id}@example.test`}, false, now(), now())`);
  return id;
}

console.log(`\n${ok} ok, ${fail} gagal`);
process.exit(fail ? 1 : 0);
