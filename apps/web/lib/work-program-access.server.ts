import "server-only";

// Satu-satunya penjaga Program Kerja (ADR-0013, ADR-0014): akses berasal dari jabatan di divisi, bukan matriks modul.
import { and, eq, isNotNull } from "drizzle-orm";
import type { createTenantDb } from "@jalajogja/db";
import { canManageMembership } from "@/lib/permissions";
import { officerInDates, termInDates } from "@/lib/officer-dates";
import { descendantsOf, treeOrder } from "@/lib/division-tree";

type TenantClient = ReturnType<typeof createTenantDb>;
type Who = { role: string; memberId: string | null };

const SEE_ALL = ["owner", "ketua", "sekretaris", "bendahara"];
const MANAGE_ALL = ["owner", "ketua", "sekretaris"];

export type ProgramScope = {
  seeAll: boolean;
  manageAll: boolean;
  /** Keputusan atasan (sahkan, kembalikan, buka revisi, tunda, batalkan) atas SEMUA divisi: Owner dan Ketua Umum. */
  approveAll: boolean;
  /** Divisi di bawah divisinya (periode aktif): boleh dilihat dan diputuskan. */
  below: string[];
  /** Ketua Umum: divisi yang sehari-hari diputuskan Ketua di bawahnya (cadangan saja, tidak ikut aksi masal). */
  delegated: string[];
  /** Periode aktif tempat orang ini menjabat, beserta divisinya (null = Pengurus Harian). */
  activeTermId: string | null;
  own: (string | null)[];
};

export async function programScope({ db: tdb, schema }: TenantClient, who: Who): Promise<ProgramScope> {
  const scope: ProgramScope = {
    seeAll: SEE_ALL.includes(who.role), manageAll: MANAGE_ALL.includes(who.role),
    approveAll: who.role === "owner" || who.role === "ketua", below: [], delegated: [], activeTermId: null, own: [],
  };
  const rows = !who.memberId ? [] : await tdb.select({
    parentId: schema.divisions.parentId,
    termId: schema.officers.termId, divisionId: schema.officers.divisionId,
    divisionTerm: schema.divisions.termId, divisionActive: schema.divisions.isActive,
  }).from(schema.officers)
    .innerJoin(schema.officerTerms, eq(schema.officerTerms.id, schema.officers.termId))
    .leftJoin(schema.divisions, eq(schema.divisions.id, schema.officers.divisionId))
    .where(and(eq(schema.officers.memberId, who.memberId), eq(schema.officers.isActive, true), officerInDates(schema), termInDates(schema), eq(schema.officerTerms.status, "active")));
  for (const r of rows) {
    // Divisi nonaktif atau milik periode lain tidak memberi apa pun
    if (r.divisionId && (!r.divisionActive || r.divisionTerm !== r.termId)) continue;
    scope.activeTermId = r.termId;
    if (!scope.own.includes(r.divisionId)) scope.own.push(r.divisionId);
  }
  // Begitu ada induk, peran Ketua saja tidak cukup: harus masih menjabat di Pengurus Harian atau divisi tanpa induk.
  // Yang jabatannya dicopot atau staf berperan ketua bukan Ketua Umum. Tanpa induk sama sekali: semua Ketua.
  if (who.role === "ketua") {
    const [layered] = await tdb.select({ id: schema.divisions.id }).from(schema.divisions)
      .innerJoin(schema.officerTerms, eq(schema.officerTerms.id, schema.divisions.termId))
      .where(and(eq(schema.officerTerms.status, "active"), isNotNull(schema.divisions.parentId))).limit(1);
    if (layered) scope.approveAll = rows.some((r) => !r.divisionId || (r.divisionActive && r.divisionTerm === r.termId && !r.parentId));
  }
  if (scope.activeTermId) {
    const all = await tdb.select({ id: schema.divisions.id, parentId: schema.divisions.parentId, isActive: schema.divisions.isActive })
      .from(schema.divisions).where(eq(schema.divisions.termId, scope.activeTermId));
    const active = new Set(all.filter((d) => d.isActive).map((d) => d.id));
    // Per divisi: menjabat di induk dan anaknya sekaligus tetap berhak atas si anak
    const under = scope.own.flatMap((d) => (d ? descendantsOf(all, [d]) : []));
    scope.below = [...new Set(under)].filter((d) => active.has(d));
    // Tingkat 2 ke bawah punya atasan di antara dirinya dan pucuk
    if (who.role === "ketua" && scope.approveAll) scope.delegated = treeOrder(all).filter((d) => d.depth >= 2).map((d) => d.id);
  }
  return scope;
}

export const hasProgramAccess = (s: ProgramScope) => s.seeAll || s.own.length > 0;

const isOwn = (s: ProgramScope, termId: string, divisionId: string | null) =>
  s.activeTermId === termId && s.own.includes(divisionId);

const isBelow = (s: ProgramScope, termId: string, divisionId: string | null) =>
  s.activeTermId === termId && !!divisionId && s.below.includes(divisionId);

export const canSeeProgram = (s: ProgramScope, termId: string, divisionId: string | null) =>
  s.seeAll || isOwn(s, termId, divisionId) || isBelow(s, termId, divisionId);

export const canApproveProgram = (s: ProgramScope, termId: string, divisionId: string | null) =>
  s.approveAll || isBelow(s, termId, divisionId);

/** Giliran orang ini sehari-hari (angka menu dan "sahkan semua"), bukan sekadar cadangan. */
export const isMyTurn = (s: ProgramScope, termId: string, divisionId: string | null) =>
  canApproveProgram(s, termId, divisionId) && !(s.activeTermId === termId && !!divisionId && s.delegated.includes(divisionId));

/** Isi/ubah/hapus draf. Periode selesai ditolak terpisah oleh pemanggil. */
export const canManageProgram = (s: ProgramScope, termId: string, divisionId: string | null) =>
  s.manageAll || isOwn(s, termId, divisionId);

/**
 * Menempatkan orang ke divisi = memberinya akses program divisi itu. Untuk diri sendiri dan pemilik akun dashboard,
 * hanya owner/ketua/sekretaris yang boleh, walaupun pelaku punya izin modul Pengurus.
 */
export const mayPlaceInDivision = (actor: Who, targetMemberId: string, targetHasAccount: boolean) =>
  canManageMembership(actor) || (!targetHasAccount && targetMemberId !== actor.memberId);
