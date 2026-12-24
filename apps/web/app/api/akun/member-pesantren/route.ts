export const dynamic = "force-dynamic";
import { claimFromRequest, getEditVersion, LOCK_LOST_MESSAGE } from "@/lib/member-lock.server";
import { NextRequest, NextResponse }   from "next/server";
import { eq }                           from "drizzle-orm";
import {
  db, members, memberOwnedPesantren,
  contacts, addresses, socialMedias,
  refProvinces, refRegencies, refDistricts, refVillages,
} from "@jalajogja/db";
import { auth }           from "@/lib/auth";
import { savePesantren, type PesantrenInput } from "@/lib/member-data/collections.server";

async function getSessionMember(req: NextRequest) {
  const session = await auth.api.getSession({ headers: req.headers });
  if (!session?.user?.id) return { error: "Login diperlukan.", status: 401 as const, member: null };
  const member = await db.query.members.findFirst({
    where: eq(members.betterAuthUserId, session.user.id),
    columns: { id: true },
  });
  if (!member) return { error: "Bukan anggota IKPM.", status: 403 as const, member: null };
  return { error: null, status: 200 as const, member };
}

// ── GET /api/akun/member-pesantren ────────────────────────────────────────────
export async function GET(req: NextRequest) {
  const { error, status, member } = await getSessionMember(req);
  if (error || !member) return NextResponse.json({ error }, { status });
  const lockVersion = await getEditVersion(member.id);   // sebelum membaca data

  const rows = await db
    .select({
      id:           memberOwnedPesantren.id,
      name:         memberOwnedPesantren.name,
      tahunBerdiri: memberOwnedPesantren.tahunBerdiri,
      luasArea:     memberOwnedPesantren.luasArea,
      namaPimpinan: memberOwnedPesantren.namaPimpinan,
      hpPimpinan:   memberOwnedPesantren.hpPimpinan,
      kurikulum:       memberOwnedPesantren.kurikulum,
      jenisPondok:     memberOwnedPesantren.jenisPondok,
      modelPendidikan: memberOwnedPesantren.modelPendidikan,
      kategoriSantri:  memberOwnedPesantren.kategoriSantri,
      santriPutra:  memberOwnedPesantren.santriPutra,
      santriPutri:  memberOwnedPesantren.santriPutri,
      asatidz:      memberOwnedPesantren.asatidz,
      asatidzah:    memberOwnedPesantren.asatidzah,
      offeredTags:  memberOwnedPesantren.offeredTags,
      neededTags:   memberOwnedPesantren.neededTags,
      coverUrl:     memberOwnedPesantren.coverUrl,
      // Kontak
      phone:            contacts.phone,
      whatsapp:         contacts.whatsapp,
      email:            contacts.email,
      isPhonePublic:    contacts.isPhonePublic,
      isWhatsappPublic: contacts.isWhatsappPublic,
      // Alamat
      addressCountry:    addresses.country,
      addressProvinceId: addresses.provinceId,
      addressRegencyId:  addresses.regencyId,
      addressDistrictId: addresses.districtId,
      addressVillageId:  addresses.villageId,
      addressDetail:     addresses.detail,
      addressPostalCode: addresses.postalCode,
      latitude: addresses.latitude,
      longitude: addresses.longitude,
      showMap: memberOwnedPesantren.showMap,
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
    .from(memberOwnedPesantren)
    .leftJoin(contacts,    eq(contacts.id,    memberOwnedPesantren.contactId))
    .leftJoin(addresses,   eq(addresses.id,   memberOwnedPesantren.addressId))
    .leftJoin(socialMedias, eq(socialMedias.id, memberOwnedPesantren.socialMediaId))
    .leftJoin(refProvinces, eq(refProvinces.id, addresses.provinceId))
    .leftJoin(refRegencies, eq(refRegencies.id, addresses.regencyId))
    .leftJoin(refDistricts, eq(refDistricts.id, addresses.districtId))
    .leftJoin(refVillages,  eq(refVillages.id,  addresses.villageId))
    .where(eq(memberOwnedPesantren.memberId, member.id));

  return NextResponse.json({ success: true, data: rows, lockVersion });
}

// ── POST /api/akun/member-pesantren — replace-all ─────────────────────────────
export async function POST(req: NextRequest) {
  const { error, status, member } = await getSessionMember(req);
  if (error || !member) return NextResponse.json({ error }, { status });

  const body = await req.json() as { entries?: PesantrenInput[] };

  if (!Array.isArray(body.entries) || body.entries.length > 50)
    return NextResponse.json({ error: "Data tidak valid." }, { status: 400 });

  if (!(await claimFromRequest(req, member.id)))
    return NextResponse.json({ error: LOCK_LOST_MESSAGE }, { status: 423 });

  try {
    const ids = await savePesantren(member.id, body.entries);
    return NextResponse.json({ success: true, ids });
  } catch (err) {
    console.error("[POST /api/akun/member-pesantren]", err);
    return NextResponse.json({ error: "Gagal menyimpan." }, { status: 500 });
  }
}
