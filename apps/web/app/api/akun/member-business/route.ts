export const dynamic = "force-dynamic";
import { claimFromRequest, getEditVersion, LOCK_LOST_MESSAGE } from "@/lib/member-lock.server";
import { NextRequest, NextResponse }                        from "next/server";
import { eq }                                                from "drizzle-orm";
import {
  db, members, memberBusinesses,
  contacts, addresses, socialMedias,
  refProvinces, refRegencies, refDistricts, refVillages,
} from "@jalajogja/db";
import { auth }            from "@/lib/auth";
import { getAkunIdentity }  from "@/lib/akun-identity";
import { saveBusinesses, CollectionInputError, type BusinessInput } from "@/lib/member-data/collections.server";

async function getSessionMember(req: NextRequest) {
  const session = await auth.api.getSession({ headers: req.headers });
  if (!session?.user?.id) return { error: "Login diperlukan.", status: 401 as const, member: null };
  const identity = await getAkunIdentity(session.user.id);
  if (!identity || identity.type !== "member" || !identity.memberId) {
    return { error: "Bukan anggota IKPM.", status: 403 as const, member: null };
  }
  return { error: null, status: 200 as const, member: { id: identity.memberId } };
}

// ── GET /api/akun/member-business ─────────────────────────────────────────────
export async function GET(req: NextRequest) {
  const { error, status, member } = await getSessionMember(req);
  if (error || !member) return NextResponse.json({ error }, { status });
  const lockVersion = await getEditVersion(member.id);   // sebelum membaca data

  const rows = await db
    .select({
      id:                 memberBusinesses.id,
      name:               memberBusinesses.name,
      brand:              memberBusinesses.brand,
      description:        memberBusinesses.description,
      category:           memberBusinesses.category,
      sector:             memberBusinesses.sector,
      businessFields:     memberBusinesses.businessFields,
      offeredTags:        memberBusinesses.offeredTags,
      neededTags:         memberBusinesses.neededTags,
      legality:           memberBusinesses.legality,
      position:           memberBusinesses.position,
      employees:          memberBusinesses.employees,
      branches:           memberBusinesses.branches,
      revenue:            memberBusinesses.revenue,
      coverUrl:           memberBusinesses.coverUrl,
      logoUrl:            memberBusinesses.logoUrl,
      contactId:          memberBusinesses.contactId,
      addressId:          memberBusinesses.addressId,
      socialMediaId:      memberBusinesses.socialMediaId,
      phone:              contacts.phone,
      whatsapp:           contacts.whatsapp,
      email:              contacts.email,
      isPhonePublic:      contacts.isPhonePublic,
      isWhatsappPublic:   contacts.isWhatsappPublic,
      addressCountry:     addresses.country,
      addressProvinceId:  addresses.provinceId,
      addressRegencyId:   addresses.regencyId,
      addressDistrictId:  addresses.districtId,
      addressVillageId:   addresses.villageId,
      addressProvinceName: refProvinces.name,
      addressRegencyName:  refRegencies.name,
      addressDistrictName: refDistricts.name,
      addressVillageName:  refVillages.name,
      addressDetail:      addresses.detail,
      addressPostalCode:  addresses.postalCode,
      latitude: addresses.latitude,
      longitude: addresses.longitude,
      showMap: memberBusinesses.showMap,
      instagram:          socialMedias.instagram,
      facebook:           socialMedias.facebook,
      linkedin:           socialMedias.linkedin,
      twitter:            socialMedias.twitter,
      youtube:            socialMedias.youtube,
      tiktok:             socialMedias.tiktok,
      website:            socialMedias.website,
    })
    .from(memberBusinesses)
    .leftJoin(contacts,     eq(contacts.id, memberBusinesses.contactId))
    .leftJoin(addresses,    eq(addresses.id, memberBusinesses.addressId))
    .leftJoin(socialMedias, eq(socialMedias.id, memberBusinesses.socialMediaId))
    .leftJoin(refProvinces, eq(refProvinces.id, addresses.provinceId))
    .leftJoin(refRegencies, eq(refRegencies.id, addresses.regencyId))
    .leftJoin(refDistricts, eq(refDistricts.id, addresses.districtId))
    .leftJoin(refVillages,  eq(refVillages.id, addresses.villageId))
    .where(eq(memberBusinesses.memberId, member.id));

  return NextResponse.json({ success: true, data: rows, lockVersion });
}

// ── POST /api/akun/member-business — replace-all ──────────────────────────────
export async function POST(req: NextRequest) {
  const { error, status, member } = await getSessionMember(req);
  if (error || !member) return NextResponse.json({ error }, { status });

  const body = (await req.json().catch(() => null) ?? {}) as { entries?: BusinessInput[] };

  if (!Array.isArray(body.entries) || body.entries.length > 50)
    return NextResponse.json({ error: "Data tidak valid." }, { status: 400 });

  if (!(await claimFromRequest(req, member.id)))
    return NextResponse.json({ error: LOCK_LOST_MESSAGE }, { status: 423 });

  try {
    const ids = await saveBusinesses(member.id, body.entries);
    return NextResponse.json({ success: true, ids });
  } catch (err) {
    if (err instanceof CollectionInputError) return NextResponse.json({ error: err.message }, { status: 400 });
    console.error("[POST /api/akun/member-business]", err);
    return NextResponse.json({ error: "Gagal menyimpan." }, { status: 500 });
  }
}
