export const dynamic = "force-dynamic";
import { safeLinkInput } from "@/lib/safe-url";
import { claimFromRequest, getEditVersion, LOCK_LOST_MESSAGE } from "@/lib/member-lock.server";
import { NextRequest, NextResponse }           from "next/server";
import { eq, and }                             from "drizzle-orm";
import {
  db, members, tenants, tenantMemberships,
  refIkpmCabang,
  generateMemberNumber,
  syncAutoTenantMemberships,
  encryptPii, hashPiiForLookup,
} from "@jalajogja/db";
import { loadMemberData } from "@/lib/member-data/loaders.server";
import { recordForumIntentOnDataEntry } from "@/lib/onboarding.server";
import { auth } from "@/lib/auth";

// ─── Helper ──────────────────────────────────────────────────────────────────

async function getSessionMember(req: NextRequest) {
  const session = await auth.api.getSession({ headers: req.headers });
  if (!session?.user?.id) return { error: "Login diperlukan.", status: 401 as const, member: null };

  const member = await db.query.members.findFirst({
    where: eq(members.betterAuthUserId, session.user.id),
    columns: {
      id: true, name: true, nik: true, stambukNumber: true, gender: true,
      birthDate: true, birthRegencyId: true, birthPlaceText: true,
      graduationYear: true, graduationPeriod: true, professionId: true, memberNumber: true,
      waliSantri: true, photoUrl: true, primaryCabangRefId: true,
      contactId: true, homeAddressId: true, socialMediaId: true, domicileStatus: true,
    },
  });

  if (!member)
    return { error: "Akun ini bukan anggota IKPM.", status: 403 as const, member: null };

  return { error: null, status: 200 as const, member };
}

// ─── GET /api/akun/member-data ────────────────────────────────────────────────
// Fetch data identitas + kontak milik anggota yang sedang login.

export async function GET(req: NextRequest) {
  const { error, status, member } = await getSessionMember(req);
  if (error || !member) return NextResponse.json({ error }, { status });
  const lockVersion = await getEditVersion(member.id);   // sebelum membaca data

  const data = await loadMemberData(member.id, req.nextUrl.searchParams.get("slug")?.trim());
  return NextResponse.json({ success: true, lockVersion, data });
}

// ─── PATCH /api/akun/member-data ──────────────────────────────────────────────
// Update identitas anggota (Step 1).
// Admin-only fields (status, joinedAt, memberNumber) tidak bisa diubah di sini.

export async function PATCH(req: NextRequest) {
  const { error, status, member } = await getSessionMember(req);
  if (error || !member) return NextResponse.json({ error }, { status });


  const body = await req.json() as {
    slug?:          string;   // forum tempat wizard diisi
    name?:           string;
    nik?:            string;
    stambukNumber?:  string;
    gender?:         "male" | "female" | null;
    birthDate?:      string | null;
    birthRegencyId?: number | null;
    birthPlaceText?: string | null;
    graduationYear?:   number | null;
    graduationPeriod?: "awal" | "akhir" | null;
    professionId?:     number | null;
    waliSantri?:          "gontor" | "alumni" | "lain" | "bukan" | null;
    photoUrl?:            string | null;
    primaryCabangRefId?:  string | null;
  };

  if (body.name !== undefined && !body.name?.trim())
    return NextResponse.json({ error: "Nama tidak boleh kosong." }, { status: 400 });

  // graduationYear wajib diisi (tidak boleh dikosongkan) dan harus tahun 4-digit lengkap —
  // cegah entri disingkat 2 digit (mis. "99" dikira mewakili 1999) yang lolos secara numerik
  // tapi salah secara semantik. Cuma divalidasi kalau field ini benar-benar disentuh (endpoint
  // ini partial-update — field yang tidak dikirim tidak boleh ikut divalidasi/diubah).
  if (body.graduationYear !== undefined) {
    const y = body.graduationYear;
    if (y === null || !Number.isInteger(y) || y < 1920 || y > new Date().getFullYear()) {
      return NextResponse.json(
        { error: "Tahun lulus KMI wajib diisi dengan tahun 4-digit lengkap (mis. 1999), bukan disingkat 2 digit." },
        { status: 400 },
      );
    }
  }

  const updateData: Record<string, unknown> = { updatedAt: new Date() };

  if (body.name          !== undefined) updateData.name           = body.name.trim();
  if (body.nik           !== undefined) {
    updateData.nik     = encryptPii(body.nik);
    updateData.nikHash = hashPiiForLookup(body.nik);
  }
  if (body.stambukNumber !== undefined) updateData.stambukNumber  = body.stambukNumber?.trim() || null;
  if (body.gender        !== undefined) updateData.gender         = body.gender               || null;
  if (body.birthDate     !== undefined) updateData.birthDate      = body.birthDate            || null;
  if (body.birthRegencyId !== undefined) updateData.birthRegencyId = body.birthRegencyId      ?? null;
  if (body.birthPlaceText !== undefined) updateData.birthPlaceText = body.birthPlaceText?.trim() || null;
  if (body.graduationYear   !== undefined) updateData.graduationYear   = body.graduationYear   ?? null;
  if (body.graduationPeriod !== undefined) updateData.graduationPeriod = body.graduationPeriod ?? null;
  if (body.professionId     !== undefined) updateData.professionId     = body.professionId     ?? null;
  if (body.waliSantri          !== undefined) updateData.waliSantri         = body.waliSantri         ?? null;
  if (body.photoUrl            !== undefined) updateData.photoUrl           = safeLinkInput(body.photoUrl);
  if (body.primaryCabangRefId  !== undefined) updateData.primaryCabangRefId = body.primaryCabangRefId  ?? null;

  if (!(await claimFromRequest(req, member.id)))
    return NextResponse.json({ error: LOCK_LOST_MESSAGE }, { status: 423 });

  // Auto-generate No. Anggota saat birthDate diisi dan member belum punya nomor
  if (!member.memberNumber) {
    const effectiveBirthDate = (body.birthDate ?? member.birthDate) || null;
    updateData.memberNumber = await generateMemberNumber(db, effectiveBirthDate);
  }

  // Dicek SEBELUM menyimpan: datanya masih belum lengkap berarti sedang mendaftar
  if (typeof body.slug === "string") await recordForumIntentOnDataEntry(body.slug, member.id)
    .catch((err) => console.error("[member-data] tanda pendaftar", err));

  await db.update(members).set(updateData).where(eq(members.id, member.id));

  // Auto-sync keanggotaan ke tenant PC IKPM Cabang & Marhalah jika tenant tersebut ada & aktif
  const finalCabangRefId = body.primaryCabangRefId !== undefined ? body.primaryCabangRefId : member.primaryCabangRefId;
  const finalGraduationYear = body.graduationYear !== undefined ? body.graduationYear : member.graduationYear;
  const finalGraduationPeriod = body.graduationPeriod !== undefined ? body.graduationPeriod : member.graduationPeriod;

  await syncAutoTenantMemberships(
    db,
    member.id,
    finalCabangRefId,
    finalGraduationYear,
    finalGraduationPeriod,
  );

  return NextResponse.json({ success: true });
}
