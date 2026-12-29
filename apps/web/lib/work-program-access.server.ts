import "server-only";

// Satu-satunya penjaga Program Kerja (ADR-0013): akses berasal dari jabatan di divisi, bukan matriks modul.
import { and, eq } from "drizzle-orm";
import type { createTenantDb } from "@jalajogja/db";
import { canManageMembership } from "@/lib/permissions";

type TenantClient = ReturnType<typeof createTenantDb>;
type Who = { role: string; memberId: string | null };

const SEE_ALL = ["owner", "ketua", "sekretaris", "bendahara"];
const MANAGE_ALL = ["owner", "ketua", "sekretaris"];

export type ProgramScope = {
  seeAll: boolean;
  manageAll: boolean;
  /** Mengesahkan, mengembalikan, membuka revisi: Ketua dan Owner saja. */
  canApprove: boolean;
  /** Periode aktif tempat orang ini menjabat, beserta divisinya (null = Pengurus Harian). */
  activeTermId: string | null;
  own: (string | null)[];
};

export async function programScope({ db: tdb, schema }: TenantClient, who: Who): Promise<ProgramScope> {
  const scope: ProgramScope = {
    seeAll: SEE_ALL.includes(who.role), manageAll: MANAGE_ALL.includes(who.role),
    canApprove: who.role === "owner" || who.role === "ketua", activeTermId: null, own: [],
  };
  if (!who.memberId) return scope;
  const rows = await tdb.select({
    termId: schema.officers.termId, divisionId: schema.officers.divisionId,
    divisionTerm: schema.divisions.termId, divisionActive: schema.divisions.isActive,
  }).from(schema.officers)
    .innerJoin(schema.officerTerms, eq(schema.officerTerms.id, schema.officers.termId))
    .leftJoin(schema.divisions, eq(schema.divisions.id, schema.officers.divisionId))
    .where(and(eq(schema.officers.memberId, who.memberId), eq(schema.officers.isActive, true), eq(schema.officerTerms.status, "active")));
  for (const r of rows) {
    // Divisi nonaktif atau milik periode lain tidak memberi apa pun
    if (r.divisionId && (!r.divisionActive || r.divisionTerm !== r.termId)) continue;
    scope.activeTermId = r.termId;
    if (!scope.own.includes(r.divisionId)) scope.own.push(r.divisionId);
  }
  return scope;
}

export const hasProgramAccess = (s: ProgramScope) => s.seeAll || s.own.length > 0;

const isOwn = (s: ProgramScope, termId: string, divisionId: string | null) =>
  s.activeTermId === termId && s.own.includes(divisionId);

export const canSeeProgram = (s: ProgramScope, termId: string, divisionId: string | null) =>
  s.seeAll || isOwn(s, termId, divisionId);

/** Isi/ubah/hapus draf. Periode selesai ditolak terpisah oleh pemanggil. */
export const canManageProgram = (s: ProgramScope, termId: string, divisionId: string | null) =>
  s.manageAll || isOwn(s, termId, divisionId);

/**
 * Menempatkan orang ke divisi = memberinya akses program divisi itu. Untuk diri sendiri dan pemilik akun dashboard,
 * hanya owner/ketua/sekretaris yang boleh, walaupun pelaku punya izin modul Pengurus.
 */
export const mayPlaceInDivision = (actor: Who, targetMemberId: string, targetHasAccount: boolean) =>
  canManageMembership(actor) || (!targetHasAccount && targetMemberId !== actor.memberId);
