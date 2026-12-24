export const dynamic = "force-dynamic";
import { claimFromRequest, getEditVersion, LOCK_LOST_MESSAGE } from "@/lib/member-lock.server";
import { NextRequest, NextResponse }                        from "next/server";
import { eq }                                                from "drizzle-orm";
import {
  db, members, memberProfessionals,
  contacts, addresses, socialMedias,
  refProvinces, refRegencies, refDistricts, refVillages,
} from "@jalajogja/db";
import { auth }            from "@/lib/auth";
import { getAkunIdentity }  from "@/lib/akun-identity";
import { saveProfessionals, type ProfessionalInput } from "@/lib/member-data/collections.server";

async function getSessionMember(req: NextRequest) {
  const session = await auth.api.getSession({ headers: req.headers });
  if (!session?.user?.id) return { error: "Login diperlukan.", status: 401 as const, member: null };
  const identity = await getAkunIdentity(session.user.id);
  if (!identity || identity.type !== "member" || !identity.memberId) {
    return { error: "Bukan anggota IKPM.", status: 403 as const, member: null };
  }
  return { error: null, status: 200 as const, member: { id: identity.memberId } };
}

// ── GET /api/akun/member-professional ──────────────────────────────────────────
export async function GET(req: NextRequest) {
  const { error, status, member } = await getSessionMember(req);
  if (error || !member) return NextResponse.json({ error }, { status });
  const lockVersion = await getEditVersion(member.id);   // sebelum membaca data

  const rows = await db
    .select({
      id:                 memberProfessionals.id,
      title:               memberProfessionals.title,
      professionCategory:  memberProfessionals.professionCategory,
      professionType:      memberProfessionals.professionType,
      specialization:      memberProfessionals.specialization,
      description:         memberProfessionals.description,
      offeredTags:         memberProfessionals.offeredTags,
      neededTags:          memberProfessionals.neededTags,
      licenseType:         memberProfessionals.licenseType,
      licenseNumber:       memberProfessionals.licenseNumber,
      employmentType:      memberProfessionals.employmentType,
      institution:         memberProfessionals.institution,
      startYear:           memberProfessionals.startYear,
      coverUrl:            memberProfessionals.coverUrl,
      // Kontak
      phone:              contacts.phone,
      whatsapp:           contacts.whatsapp,
      email:              contacts.email,
      isPhonePublic:      contacts.isPhonePublic,
      isWhatsappPublic:   contacts.isWhatsappPublic,
      isEmailPublic:      contacts.isEmailPublic,
      // Alamat
      addressCountry:    addresses.country,
      addressProvinceId: addresses.provinceId,
      addressRegencyId:  addresses.regencyId,
      addressDistrictId: addresses.districtId,
      addressVillageId:  addresses.villageId,
      addressDetail:     addresses.detail,
      addressPostalCode: addresses.postalCode,
      // Nama wilayah (resolved dari ref tables)
      addressProvinceName: refProvinces.name,
      addressRegencyName:  refRegencies.name,
      addressDistrictName: refDistricts.name,
      addressVillageName:  refVillages.name,
      // Sosmed
      instagram: socialMedias.instagram,
      facebook:  socialMedias.facebook,
      linkedin:  socialMedias.linkedin,
      twitter:   socialMedias.twitter,
      youtube:   socialMedias.youtube,
      tiktok:    socialMedias.tiktok,
      website:   socialMedias.website,
    })
    .from(memberProfessionals)
    .leftJoin(contacts,     eq(contacts.id,     memberProfessionals.contactId))
    .leftJoin(addresses,    eq(addresses.id,    memberProfessionals.addressId))
    .leftJoin(socialMedias, eq(socialMedias.id, memberProfessionals.socialMediaId))
    .leftJoin(refProvinces, eq(refProvinces.id, addresses.provinceId))
    .leftJoin(refRegencies, eq(refRegencies.id, addresses.regencyId))
    .leftJoin(refDistricts, eq(refDistricts.id, addresses.districtId))
    .leftJoin(refVillages,  eq(refVillages.id,  addresses.villageId))
    .where(eq(memberProfessionals.memberId, member.id));

  return NextResponse.json({ success: true, data: rows, lockVersion });
}

// ── POST /api/akun/member-professional — replace-all ────────────────────────────
export async function POST(req: NextRequest) {
  const { error, status, member } = await getSessionMember(req);
  if (error || !member) return NextResponse.json({ error }, { status });

  const body = await req.json() as { entries?: ProfessionalInput[] };

  if (!Array.isArray(body.entries) || body.entries.length > 50)
    return NextResponse.json({ error: "Data tidak valid." }, { status: 400 });

  if (!(await claimFromRequest(req, member.id)))
    return NextResponse.json({ error: LOCK_LOST_MESSAGE }, { status: 423 });

  try {
    const ids = await saveProfessionals(member.id, body.entries);
    return NextResponse.json({ success: true, ids });
  } catch (err) {
    console.error("[POST /api/akun/member-professional]", err);
    return NextResponse.json({ error: "Gagal menyimpan." }, { status: 500 });
  }
}
