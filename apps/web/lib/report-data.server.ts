import { loadLetterRecap } from "@/lib/letter-recap.server";
import "server-only";
// Data otomatis Laporan Tahunan. Semua angka hanya DEFAULT — isian pengurus (content.fields) selalu menang.
import { and, asc, between, desc, eq, inArray, isNotNull, sql } from "drizzle-orm";
import {
  addresses, createTenantDb, db, getSettings, members, memberBusinesses, memberOwnedPesantren, refProvinces, tenantMemberships,
  type ReportContent,
} from "@jalajogja/db";
import { PROGRAMS, isUuid } from "@/lib/activities";
import { getTenantSeoBase } from "@/lib/tenant-seo";
import { FINANCE_ROWS } from "@/lib/report-fields";
import { memberStats } from "@/lib/member-stats";
import { cleanFinance, financeAmounts, periodMonths } from "@/lib/report-finance";
import { displayOrder, divisionRows } from "@/lib/officer-board";

/** Pengurus aktif dari periode yang menimpa masa laporan (yang sedang berjalan didahulukan). */
export async function loadReportOfficers(tdb: ReturnType<typeof createTenantDb>, from: string, to: string) {
  const { db: client, schema } = tdb;
  const terms = await client.select().from(schema.officerTerms).orderBy(desc(schema.officerTerms.startDate));
  const overlap = terms.filter((t) => t.status !== "draft" && t.startDate <= to && (!t.endDate || t.endDate >= from));
  const term = overlap.find((t) => t.status === "active") ?? overlap[0];
  if (!term) return [];
  const officers = await client.select().from(schema.officers)
    .where(and(eq(schema.officers.isActive, true), eq(schema.officers.termId, term.id))).orderBy(asc(schema.officers.createdAt));
  const divisions = await client.select().from(schema.divisions).where(eq(schema.divisions.termId, term.id));
  // Urutannya sama dengan susunan publik: tanpa divisi dulu, lalu nomor urut divisi; koordinator paling depan
  const groups = [{ id: null as string | null, name: "" }, ...divisionRows(divisions).flat()];
  const known = new Set(divisions.map((d) => d.id));
  return groups.flatMap((g) => officers
    .filter((o) => (o.divisionId && known.has(o.divisionId) ? o.divisionId : null) === g.id)
    .sort((a, b) => displayOrder(a.sortOrder) - displayOrder(b.sortOrder))
    .map((o) => ({ ...o, divisionName: g.name })));
}

export type ReportTenant = { id: string; name: string; tenantType: string };
type Report = { year: number; periodStart: string; periodEnd: string; content: ReportContent };

const day = (d: string) => new Date(`${d}T00:00:00Z`).toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
const month = (d: string) => new Date(`${d}T00:00:00Z`).toLocaleDateString("id-ID", { month: "long", year: "numeric", timeZone: "UTC" });
export const formatDay = day;
const str = (v: unknown) => (typeof v === "string" ? v.trim() : "");

export async function loadReportData(slug: string, tenant: ReportTenant, report: Report) {
  const tdb = createTenantDb(slug);
  const { schema } = tdb;
  const forum = tenant.tenantType === "forum";

  // Anggota aktif: forum = punya nomor induk forum (sudah klaim akun atau belum), bukan yang ditangguhkan/ditolak.
  const active = and(
    eq(tenantMemberships.tenantId, tenant.id),
    forum
      ? and(isNotNull(tenantMemberships.membershipNumber),
            sql`coalesce(${tenantMemberships.forumStatus}, 'active') not in ('suspended','rejected')`)
      : eq(tenantMemberships.status, "active"),
  );
  const memberIds = db.select({ id: tenantMemberships.memberId }).from(tenantMemberships).where(active);

  const [general, contact, display, activityRows, officerRows, memberRows, businessRows, pesantren, letters, documents] = await Promise.all([
    getSettings(tdb, "general"),
    getSettings(tdb, "contact"),
    getSettings(tdb, "display"),
    tdb.db.select().from(schema.activities)
      .where(between(schema.activities.startDate, report.periodStart, report.periodEnd))
      .orderBy(asc(schema.activities.startDate)),
    loadReportOfficers(tdb, report.periodStart, report.periodEnd),
    db.select({
      id: members.id, number: tenantMemberships.membershipNumber, joinedAt: tenantMemberships.joinedAt,
      createdAt: tenantMemberships.createdAt, gender: members.gender, graduationYear: members.graduationYear,
      province: refProvinces.name,
    }).from(tenantMemberships)
      .innerJoin(members, eq(members.id, tenantMemberships.memberId))
      .leftJoin(addresses, eq(addresses.id, members.homeAddressId))
      .leftJoin(refProvinces, eq(refProvinces.id, addresses.provinceId))
      .where(active),
    db.select({ memberId: memberBusinesses.memberId, sector: memberBusinesses.sector, fields: memberBusinesses.businessFields, revenue: memberBusinesses.revenue })
      .from(memberBusinesses)
      .where(and(inArray(memberBusinesses.memberId, memberIds), eq(memberBusinesses.isActive, true))),
    db.select({ n: sql<number>`count(*)::int` }).from(memberOwnedPesantren)
      .where(inArray(memberOwnedPesantren.memberId, memberIds)),
    loadLetterRecap(tdb, report.periodStart, report.periodEnd),
    tdb.db.select({ n: sql<number>`count(*)::int` }).from(schema.documents),
  ]);

  // Kegiatan tanpa tautan dokumentasi tetapi punya berita di website: tautan berita itu yang dicetak
  const postIds = [...new Set(activityRows.flatMap((a) => a.postIds))];
  const posts = postIds.length
    ? await tdb.db.select({ id: schema.posts.id, slug: schema.posts.slug }).from(schema.posts)
        .where(and(inArray(schema.posts.id, postIds), eq(schema.posts.status, "published")))
    : [];
  const baseUrl = posts.length ? (await getTenantSeoBase(slug)).baseUrl : "";
  // Kegiatan dari Event (docs/rencana-event-sinergi.md): draft/batal tidak ikut; peserta = hadir, kalau belum ada = terkonfirmasi
  const eventIds = activityRows.map((a) => a.detail.eventId).filter(isUuid);
  const [events, regs] = eventIds.length
    ? await Promise.all([
        tdb.db.select({ id: schema.events.id, status: schema.events.status }).from(schema.events).where(inArray(schema.events.id, eventIds)),
        tdb.db.select({ eventId: schema.eventRegistrations.eventId, status: schema.eventRegistrations.status, n: sql<number>`count(*)::int` })
          .from(schema.eventRegistrations).where(inArray(schema.eventRegistrations.eventId, eventIds))
          .groupBy(schema.eventRegistrations.eventId, schema.eventRegistrations.status),
      ])
    : [[], []];
  const hidden = new Set(events.filter((e) => e.status === "draft" || e.status === "cancelled").map((e) => e.id));
  const heads = (id: string, status: string) => regs.find((r) => r.eventId === id && r.status === status)?.n ?? 0;
  const fromEvents = activityRows.filter((a) => !hidden.has(a.detail.eventId ?? "")).map((a) => {
    const id = a.detail.eventId;
    if (!id) return a;
    return {
      ...a,
      participants: a.participants ?? (heads(id, "attended") || heads(id, "confirmed") || null),
      // Harapan tidak ditulis sebagai capaian
      result: a.result || (a.detail.expected ? `Target: ${a.detail.expected}` : null),
    };
  });
  const activities = fromEvents.map((a) => {
    const post = posts.find((p) => a.postIds.includes(p.id));
    return !a.docUrl && post ? { ...a, docUrl: `${baseUrl}/post/${post.slug}` } : a;
  });

  const stats = memberStats(memberRows, businessRows, report.year);
  const officerNames = officerRows.length
    ? await db.select({ id: members.id, name: members.name }).from(members)
        .where(inArray(members.id, officerRows.map((o) => o.memberId)))
    : [];
  const nameOf = new Map(officerNames.map((m) => [m.id, m.name]));
  const officers = officerRows.map((o) => ({
    name: nameOf.get(o.memberId) ?? "-", position: o.position,
    division: o.divisionName,
    start: o.periodStart, end: o.periodEnd,
  }));
  const holder = (word: string) =>
    officers.find((o) => new RegExp(`^${word}( umum)?$`, "i").test(o.position.trim()))?.name
    ?? officers.find((o) => o.position.toLowerCase().includes(word) && !/wakil/i.test(o.position))?.name ?? "";
  const starts = officers.map((o) => o.start?.slice(0, 4)).filter(Boolean).sort();
  const ends = officers.map((o) => o.end?.slice(0, 4)).filter(Boolean).sort();
  const term = starts.length ? `${starts[0]} - ${ends.length ? ends[ends.length - 1] : "sekarang"}` : "";

  const orgName = str(general["site_name"]) || tenant.name;
  const address = str((contact["contact_address"] as { detail?: string } | undefined)?.detail);
  const socials = Object.entries((contact["socials"] as Record<string, string> | undefined) ?? {})
    .filter(([, v]) => str(v)).map(([k]) => k);
  const periodText = `${month(report.periodStart)} sampai dengan ${month(report.periodEnd)}`;

  const auto: Record<string, string> = {
    "identity.name": orgName,
    "identity.scope": forum ? "Nasional" : "",
    "identity.address": address,
    "identity.ketua": holder("ketua"),
    "identity.sekretaris": holder("sekretaris"),
    "identity.bendahara": holder("bendahara"),
    "identity.term": term,
    "identity.contact": str(contact["contact_phone"]),
    "member.alumni": "-",
    "member.aktif": String(stats.total),
    "member.wilayah": forum ? "-" : "",
    "member.luar": forum ? "-" : "",
    "member.baru": String(stats.fresh),
    "member.berubah": "-",
    "admin.suratMasuk": `${letters.total.in} surat tercatat`,
    "admin.suratKeluar": `${letters.total.out} surat tercatat`,
    "admin.arsip": `${documents[0]?.n ?? 0} dokumen tersimpan; ${activities.reduce((n, a) => n + a.photoIds.length, 0)} foto kegiatan`,
    "admin.kepengurusan": `${officers.length} pengurus tercatat`,
    "admin.pesantren": `${pesantren[0]?.n ?? 0} pesantren terdata`,
    "admin.bisnis": `${businessRows.length} usaha terdata`,
    "admin.media": ["Website", ...socials].join(", "),
    "latar": `${orgName} merupakan bagian dari organisasi IKPM Gontor yang memiliki tanggung jawab dalam menjaga nilai-nilai Pondok Modern Darussalam Gontor, mempererat silaturahim anggota, serta melaksanakan program organisasi sesuai dengan arah kebijakan Pimpinan Pusat IKPM Gontor.\n\nLaporan tahunan ini disusun sebagai bentuk pertanggungjawaban atas pelaksanaan kegiatan dan program kerja selama tahun ${report.year}, sekaligus menjadi bahan evaluasi untuk meningkatkan kualitas organisasi dan pengabdian pada periode berikutnya.`,
    "maksud": `Laporan ini dimaksudkan untuk menyampaikan perkembangan organisasi dan pelaksanaan program kerja ${orgName} kepada Pimpinan Pusat IKPM Gontor. Adapun tujuannya adalah:\n1. Menyampaikan pelaksanaan dan capaian program kerja tahunan.\n2. Mengevaluasi perkembangan serta kendala organisasi.\n3. Menjadi bahan pertimbangan dalam pengembangan program kerja berikutnya.\n4. Mendokumentasikan kegiatan dan kontribusi organisasi.`,
    "periode": `Laporan ini mencakup pelaksanaan kegiatan ${orgName} selama periode ${periodText}.`,
    "koordinasi": "Koordinasi dengan Pimpinan Pusat IKPM Gontor dilaksanakan melalui rapat, komunikasi, konsultasi, dan kunjungan. Koordinasi tersebut bertujuan untuk menjaga keselarasan pelaksanaan program dan kebijakan organisasi.",
    "penutup": `Demikian laporan tahunan ${orgName} tahun ${report.year} ini disusun sebagai bentuk pertanggungjawaban atas pelaksanaan kegiatan dan program kerja organisasi.\n\nKami menyadari bahwa pelaksanaan program selama periode ini masih memiliki kekurangan dan memerlukan penyempurnaan. Oleh karena itu, laporan ini diharapkan dapat menjadi bahan evaluasi dan pertimbangan dalam meningkatkan kualitas organisasi serta kontribusinya bagi Pondok Modern Darussalam Gontor dan masyarakat.\n\nAtas perhatian, arahan, dan pembinaan Pimpinan Pusat IKPM Gontor, kami menyampaikan terima kasih.`,
    "cover.kicker": "Laporan Tahunan",
    "cover.year": String(report.year),
    "cover.name": orgName,
    "cover.tagline": "",
    "cover.place": "",
    "cover.date": "",
  };

  const saved = report.content.fields ?? {};
  const value = (key: string) => saved[key] ?? auto[key] ?? "";
  const plans = report.content.plans ?? [];

  const detail = cleanFinance(report.content.finance);
  const { amounts, auto: fromDetail } = financeAmounts(saved, detail);
  const money = (key: string) => amounts[key] ?? (Number(saved[key] ?? 0) || 0);
  const income = FINANCE_ROWS.filter((r) => r.side === "in").reduce((n, r) => n + money(r.key), 0);
  const expense = FINANCE_ROWS.filter((r) => r.side === "out").reduce((n, r) => n + money(r.key), 0);
  const openingBalance = money("fin.saldoAwal");
  const financeFilled = ["fin.saldoAwal", ...FINANCE_ROWS.map((r) => r.key)].some((k) => saved[k]) || fromDetail.in || fromDetail.out;

  // Yang masih kurang sebelum laporan layak dikirim
  const missing: { tab: string; label: string }[] = [];
  for (const p of PROGRAMS) {
    const n = activities.filter((a) => a.kind === "kegiatan" && a.program === p.id).length;
    if (!n && !value(`belum.${p.id}`)) missing.push({ tab: "kegiatan", label: `Program ${p.roman} belum ada kegiatan (atau tulis alasannya di Evaluasi Program)` });
    if (n && !value(`eval.${p.id}`)) missing.push({ tab: "program", label: `Evaluasi Program ${p.roman}` });
  }
  if (!activities.some((a) => a.kind === "rapat")) missing.push({ tab: "kegiatan", label: "Belum ada catatan rapat" });
  if (!value("identity.ketua") || !value("identity.sekretaris")) missing.push({ tab: "profil", label: "Nama Ketua dan Sekretaris" });
  if (!value("identity.address")) missing.push({ tab: "profil", label: "Alamat sekretariat" });
  if (!financeFilled) missing.push({ tab: "administrasi", label: "Keuangan" });
  for (const [k, label] of [["capaian", "Capaian organisasi"], ["kendala", "Kendala dan tantangan"], ["rekomendasi", "Rekomendasi ke PP"]]) {
    if (!value(k!)) missing.push({ tab: "rencana", label: label! });
  }
  if (!plans.length) missing.push({ tab: "rencana", label: "Rencana tindak lanjut" });
  if (letters.drafts.in + letters.drafts.out) missing.push({ tab: "administrasi", label: `${letters.drafts.in + letters.drafts.out} surat masih Draft, belum dihitung (Surat → Rekap)` });
  if (!value("cover.place") || !value("cover.date")) missing.push({ tab: "sampul", label: "Kota dan tanggal penyusunan" });

  return {
    auto, value, plans, activities, officers, missing, forum, settings: { general, contact, display },
    stats,
    letters,
    ledger: { detail, months: periodMonths(report.periodStart, report.periodEnd) },
    cover: report.content.cover ?? null,
    finance: { openingBalance, income, expense, closing: openingBalance + income - expense, filled: financeFilled, money },
  };
}
export type ReportData = Awaited<ReturnType<typeof loadReportData>>;
