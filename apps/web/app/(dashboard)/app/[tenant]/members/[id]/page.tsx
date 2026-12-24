import { Can } from "@/components/dashboard/permission-context";
import Link from "next/link";
import { getEditVersion } from "@/lib/member-lock.server";
import { notFound, redirect } from "next/navigation";
import { eq, and } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { ChevronLeft, Pencil } from "lucide-react";
import {
  db,
  members,
  tenantMemberships,
  contacts,
  addresses,
  socialMedias,
  memberEducations,
  memberBusinesses,
  memberOwnedPesantren,
  refProfessions,
  refIkpmCabang,
  refRegencies,
  refProvinces,
  refDistricts,
  createTenantDb,
  decryptPii,
} from "@jalajogja/db";
import { getTenantAccess } from "@/lib/tenant";
import { hasReadAccess } from "@/lib/permissions";
import { getEnabledEkosistemModules, getEkosistemModuleLabels } from "@/lib/ekosistem-modules.server";
import { resolveEkosistemModuleLabel } from "@/lib/ekosistem-modules";
import { getTaxonomyOverrides } from "@/lib/taxonomy-overrides.server";
import { displayPhone }   from "@/lib/phone";
import { checkMemberEligibility } from "@/lib/member-eligibility";
import { resolveForumStatusBadge, shouldShowAccountBadge, type ForumStatus } from "@/lib/forum-status-badge";
import { ForumStatusActions } from "@/components/members/forum-status-actions";
import { DeleteMemberButton } from "./delete-button";
import {
  EducationSection,
  BusinessSection,
  PesantrenSection,
  type BizRow,
} from "./member-data-sections";

// ─── Alias untuk join tabel yang sama lebih dari sekali ──────────────────────
// (kelahiran vs alamat rumah; alamat rumah vs alamat usaha)
const addrRegencies  = alias(refRegencies, "addr_regency");
const addrProvinces  = alias(refProvinces, "addr_province");
const addrDistricts  = alias(refDistricts, "addr_district");
const bizContacts    = alias(contacts,     "biz_contact");
const bizAddresses   = alias(addresses,    "biz_address");
const bizSocialMedias = alias(socialMedias, "biz_social");
const bizRegencies   = alias(refRegencies, "biz_regency");
const bizProvinces   = alias(refProvinces, "biz_province");
const bizDistricts   = alias(refDistricts, "biz_district");

const pesContacts    = alias(contacts,     "pes_contact");
const pesAddresses   = alias(addresses,    "pes_address");
const pesSocialMedias = alias(socialMedias, "pes_social");
const pesRegencies   = alias(refRegencies, "pes_regency");
const pesProvinces   = alias(refProvinces, "pes_province");
const pesDistricts   = alias(refDistricts, "pes_district");

// ─── Label maps ──────────────────────────────────────────────────────────────

const STATUS_LABEL: Record<string, string> = {
  active: "Aktif",
  inactive: "Tidak Aktif",
  alumni: "Alumni",
};
const STATUS_COLOR: Record<string, string> = {
  active: "bg-green-100 text-green-700",
  inactive: "bg-zinc-100 text-zinc-600",
  alumni: "bg-blue-100 text-blue-700",
};
const GENDER_LABEL: Record<string, string> = {
  male: "Laki-laki",
  female: "Perempuan",
};
const DOMICILE_LABEL: Record<string, string> = {
  permanent: "Permanen",
  temporary: "Sementara / Perantau",
};

// ─── Sub-komponen ─────────────────────────────────────────────────────────────

function Row({ label, value }: { label: string; value?: string | null }) {
  return (
    <div className="grid grid-cols-3 gap-2 py-3 border-b last:border-0">
      <dt className="text-sm text-muted-foreground">{label}</dt>
      <dd className="col-span-2 text-sm font-medium">{value || "—"}</dd>
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="rounded-xl border bg-card p-5 mb-4">
      <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-muted-foreground">
        {title}
      </h2>
      {children}
    </section>
  );
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export default async function MemberDetailPage({
  params,
}: {
  params: Promise<{ tenant: string; id: string }>;
}) {
  const { tenant: slug, id: memberId } = await params;

  const access = await getTenantAccess(slug);
  if (!access) redirect("/dashboard-redirect");
  if (!hasReadAccess(access.tenantUser, "anggota")) redirect(`/app/${slug}/dashboard`);

  // Ambil semua data anggota secara paralel
  // Dibaca sebelum datanya: dipakai mendeteksi layar basi saat mulai edit
  const lockVersion = await getEditVersion(memberId);

  const [row, educations, businesses, pesantrenList, enabledModules, taxonomyOverrides, moduleLabels] = await Promise.all([
    // Identitas + kontak + alamat + sosmed + profesi + kelahiran
    db
      .select({
        id: members.id,
        memberNumber: members.memberNumber,
        stambukNumber: members.stambukNumber,
        nik: members.nik,
        name: members.name,
        gender: members.gender,
        birthDate: members.birthDate,
        birthPlaceText: members.birthPlaceText,
        birthRegencyName: refRegencies.name,
        birthProvinceName: refProvinces.name,
        graduationYear: members.graduationYear,
        professionName: refProfessions.name,
        primaryCabangNama: refIkpmCabang.nama,
        domicileStatus: members.domicileStatus,
        // Kontak
        phone: contacts.phone,
        whatsapp: contacts.whatsapp,
        contactEmail: contacts.email,
        // Alamat rumah
        addrProvinceName: addrProvinces.name,
        addrRegencyName:  addrRegencies.name,
        addrDistrictName: addrDistricts.name,
        addrDetail:       addresses.detail,
        addrPostalCode:   addresses.postalCode,
        // Sosial media
        instagram: socialMedias.instagram,
        facebook:  socialMedias.facebook,
        linkedin:  socialMedias.linkedin,
        twitter:   socialMedias.twitter,
        youtube:   socialMedias.youtube,
        tiktok:    socialMedias.tiktok,
        website:   socialMedias.website,
        // Keanggotaan
        status:        tenantMemberships.status,
        forumStatus:   tenantMemberships.forumStatus,
        membershipNumber: tenantMemberships.membershipNumber,
        betterAuthUserId: members.betterAuthUserId,
        joinedAt:      tenantMemberships.joinedAt,
        registeredVia: tenantMemberships.registeredVia,
      })
      .from(members)
      .innerJoin(
        tenantMemberships,
        and(
          eq(tenantMemberships.memberId, members.id),
          eq(tenantMemberships.tenantId, access.tenant.id)
        )
      )
      .leftJoin(contacts,       eq(contacts.id,       members.contactId))
      .leftJoin(addresses,      eq(addresses.id,      members.homeAddressId))
      .leftJoin(socialMedias,   eq(socialMedias.id,   members.socialMediaId))
      .leftJoin(refProfessions, eq(refProfessions.id, members.professionId))
      .leftJoin(refIkpmCabang,  eq(refIkpmCabang.id,  members.primaryCabangRefId))
      .leftJoin(refRegencies,   eq(refRegencies.id,   members.birthRegencyId))
      .leftJoin(refProvinces,   eq(refProvinces.id,   refRegencies.provinceId))
      .leftJoin(addrDistricts,  eq(addrDistricts.id,  addresses.districtId))
      .leftJoin(addrRegencies,  eq(addrRegencies.id,  addresses.regencyId))
      .leftJoin(addrProvinces,  eq(addrProvinces.id,  addresses.provinceId))
      .where(eq(members.id, memberId))
      .limit(1)
      .then((r) => r[0]),

    // Riwayat pendidikan
    db
      .select()
      .from(memberEducations)
      .where(eq(memberEducations.memberId, memberId)),

    // Data usaha — semua field + alamat + kontak + sosmed per usaha
    db
      .select({
        id:          memberBusinesses.id,
        name:        memberBusinesses.name,
        brand:       memberBusinesses.brand,
        description: memberBusinesses.description,
        category:    memberBusinesses.category,
        sector:      memberBusinesses.sector,
        businessFields: memberBusinesses.businessFields,
        offeredTags: memberBusinesses.offeredTags,
        neededTags:  memberBusinesses.neededTags,
        legality:    memberBusinesses.legality,
        position:    memberBusinesses.position,
        employees:   memberBusinesses.employees,
        branches:    memberBusinesses.branches,
        revenue:     memberBusinesses.revenue,
        bizCoverUrl: memberBusinesses.coverUrl,
        bizLogoUrl:  memberBusinesses.logoUrl,
        // Kontak usaha
        bizPhone:    bizContacts.phone,
        bizWhatsapp: bizContacts.whatsapp,
        bizEmail:    bizContacts.email,
        // Alamat usaha
        bizCountry: bizAddresses.country,
        bizProvinceId: bizAddresses.provinceId,
        bizRegencyId: bizAddresses.regencyId,
        bizDistrictId: bizAddresses.districtId,
        bizVillageId: bizAddresses.villageId,
        bizAddrDetail:    bizAddresses.detail,
        bizAddrPostal:    bizAddresses.postalCode,
        bizDistrictName:  bizDistricts.name,
        bizRegencyName:   bizRegencies.name,
        bizProvinceName:  bizProvinces.name,
        // Sosial media usaha
        bizInstagram: bizSocialMedias.instagram,
        bizFacebook:  bizSocialMedias.facebook,
        bizLinkedin:  bizSocialMedias.linkedin,
        bizTwitter:   bizSocialMedias.twitter,
        bizYoutube:   bizSocialMedias.youtube,
        bizTiktok:    bizSocialMedias.tiktok,
        bizWebsite:   bizSocialMedias.website,
      })
      .from(memberBusinesses)
      .leftJoin(bizContacts,    eq(bizContacts.id,    memberBusinesses.contactId))
      .leftJoin(bizAddresses,   eq(bizAddresses.id,   memberBusinesses.addressId))
      .leftJoin(bizSocialMedias,eq(bizSocialMedias.id,memberBusinesses.socialMediaId))
      .leftJoin(bizDistricts,   eq(bizDistricts.id,   bizAddresses.districtId))
      .leftJoin(bizRegencies,   eq(bizRegencies.id,   bizAddresses.regencyId))
      .leftJoin(bizProvinces,   eq(bizProvinces.id,   bizAddresses.provinceId))
      .where(eq(memberBusinesses.memberId, memberId)),

    // Pesantren yang dimiliki / dikelola anggota
    db
      .select({
        id:            memberOwnedPesantren.id,
        name:          memberOwnedPesantren.name,
        tahunBerdiri:  memberOwnedPesantren.tahunBerdiri,
        luasArea:      memberOwnedPesantren.luasArea,
        namaPimpinan:  memberOwnedPesantren.namaPimpinan,
        hpPimpinan:    memberOwnedPesantren.hpPimpinan,
        kurikulum:     memberOwnedPesantren.kurikulum,
        jenisPondok:   memberOwnedPesantren.jenisPondok,
        modelPendidikan: memberOwnedPesantren.modelPendidikan,
        kategoriSantri:  memberOwnedPesantren.kategoriSantri,
        santriPutra:   memberOwnedPesantren.santriPutra,
        santriPutri:   memberOwnedPesantren.santriPutri,
        asatidz:       memberOwnedPesantren.asatidz,
        asatidzah:     memberOwnedPesantren.asatidzah,
        offeredTags:   memberOwnedPesantren.offeredTags,
        neededTags:    memberOwnedPesantren.neededTags,
        pesCoverUrl:   memberOwnedPesantren.coverUrl,
        pesPhone:      pesContacts.phone,
        pesWhatsapp:   pesContacts.whatsapp,
        pesEmail:      pesContacts.email,
        pesCountry: pesAddresses.country,
        pesProvinceId: pesAddresses.provinceId,
        pesRegencyId: pesAddresses.regencyId,
        pesDistrictId: pesAddresses.districtId,
        pesVillageId: pesAddresses.villageId,
        pesIsPhonePublic:    pesContacts.isPhonePublic,
        pesIsWhatsappPublic: pesContacts.isWhatsappPublic,
        pesAddrDetail:   pesAddresses.detail,
        pesAddrPostal:   pesAddresses.postalCode,
        pesDistrictName: pesDistricts.name,
        pesRegencyName:  pesRegencies.name,
        pesProvinceName: pesProvinces.name,
        pesInstagram:  pesSocialMedias.instagram,
        pesFacebook:   pesSocialMedias.facebook,
        pesLinkedin:   pesSocialMedias.linkedin,
        pesTwitter:    pesSocialMedias.twitter,
        pesYoutube:    pesSocialMedias.youtube,
        pesTiktok:     pesSocialMedias.tiktok,
        pesWebsite:    pesSocialMedias.website,
      })
      .from(memberOwnedPesantren)
      .leftJoin(pesContacts,    eq(pesContacts.id,    memberOwnedPesantren.contactId))
      .leftJoin(pesAddresses,   eq(pesAddresses.id,   memberOwnedPesantren.addressId))
      .leftJoin(pesSocialMedias, eq(pesSocialMedias.id, memberOwnedPesantren.socialMediaId))
      .leftJoin(pesDistricts,   eq(pesDistricts.id,   pesAddresses.districtId))
      .leftJoin(pesRegencies,   eq(pesRegencies.id,   pesAddresses.regencyId))
      .leftJoin(pesProvinces,   eq(pesProvinces.id,   pesAddresses.provinceId))
      .where(eq(memberOwnedPesantren.memberId, memberId))
      .orderBy(memberOwnedPesantren.createdAt),

    // Modul ekosistem aktif tenant ini — section Usaha/Pesantren hilang kalau dimatikan
    getEnabledEkosistemModules(createTenantDb(slug)),

    // Label Kategori/Sektor/Bidang Usaha custom tenant (docs/arsitektur-ekosistem.md § 10)
    getTaxonomyOverrides(createTenantDb(slug)),

    // Label custom nama modul "Usaha"/"Pesantren" (2026-08-07, /ekosistem/pengaturan)
    getEkosistemModuleLabels(createTenantDb(slug)),
  ]);

  if (!row) notFound();

  const isForumTenant = access.tenant.tenantType === "forum";
  const hasAccount = !!row.betterAuthUserId;
  const forumStatus = row.forumStatus as ForumStatus | null;
  const showAccountBadge = shouldShowAccountBadge(isForumTenant, forumStatus, hasAccount);

  // "Data Belum Lengkap" (§ 8 docs/arsitektur-gabung-forum.md) — cabang/marhalah, murni label,
  // sama kondisi dengan yang dipakai /members (list).
  let showIncompleteBadge = false;
  if (!isForumTenant && row.status === "active") {
    const eligibility = await checkMemberEligibility(memberId, []);
    showIncompleteBadge = !eligibility.eligible;
  }

  let headerBadgeLabel: string;
  let headerBadgeColor: string;
  if (isForumTenant) {
    const badge = resolveForumStatusBadge(forumStatus, hasAccount);
    headerBadgeLabel = badge.label;
    headerBadgeColor = badge.colorClass;
  } else if (showIncompleteBadge) {
    headerBadgeLabel = "Data Belum Lengkap";
    headerBadgeColor = "bg-amber-100 text-amber-700";
  } else {
    headerBadgeLabel = STATUS_LABEL[row.status ?? "active"];
    headerBadgeColor = STATUS_COLOR[row.status ?? "active"];
  }

  // Format tempat lahir
  const birthPlace = row.birthRegencyName
    ? `${row.birthRegencyName}${row.birthProvinceName ? `, ${row.birthProvinceName}` : ""}`
    : (row.birthPlaceText ?? null);

  // Format tanggal lahir
  let birthDateFormatted: string | null = null;
  if (row.birthDate) {
    try {
      const d = new Date(row.birthDate);
      if (!isNaN(d.getTime())) {
        birthDateFormatted = d.toLocaleDateString("id-ID", {
          day: "numeric",
          month: "long",
          year: "numeric",
        });
      } else {
        birthDateFormatted = String(row.birthDate);
      }
    } catch {
      birthDateFormatted = String(row.birthDate);
    }
  }

  // Format tanggal bergabung
  let joinedAtFormatted: string | null = null;
  if (row.joinedAt) {
    try {
      const d = new Date(row.joinedAt);
      if (!isNaN(d.getTime())) {
        joinedAtFormatted = d.toLocaleDateString("id-ID", {
          day: "numeric",
          month: "long",
          year: "numeric",
        });
      } else {
        joinedAtFormatted = String(row.joinedAt);
      }
    } catch {
      joinedAtFormatted = String(row.joinedAt);
    }
  }

  // Sosial media anggota yang terisi
  const socialLinks = [
    { label: "Instagram", value: row.instagram },
    { label: "Facebook",  value: row.facebook },
    { label: "LinkedIn",  value: row.linkedin },
    { label: "Twitter/X", value: row.twitter },
    { label: "YouTube",   value: row.youtube },
    { label: "TikTok",    value: row.tiktok },
    { label: "Website",   value: row.website },
  ].filter((s) => s.value);

  return (
    <div className="p-6 max-w-2xl mx-auto">
      {/* Breadcrumb */}
      <Link
        href={`/app/${slug}/members`}
        className="mb-4 flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
      >
        <ChevronLeft className="h-4 w-4" /> Daftar Anggota
      </Link>

      {/* Header */}
      <div className="mb-6 flex items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">{row.name}</h1>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <span
              className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${headerBadgeColor}`}
            >
              {headerBadgeLabel}
            </span>
            {showAccountBadge && (
              <span className="rounded-full bg-muted px-2 py-0.5 text-[10px] font-medium text-muted-foreground">
                Belum Klaim Akun
              </span>
            )}
            {row.memberNumber && (
              <span className="font-mono text-xs text-muted-foreground">
                {row.memberNumber}
              </span>
            )}
          </div>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          {isForumTenant && (
            <ForumStatusActions slug={slug} memberId={memberId} forumStatus={forumStatus} />
          )}
          <Link
            href={`/app/${slug}/members/${memberId}/edit`}
            className="flex items-center gap-1.5 rounded-lg border px-3 py-2 text-sm font-medium hover:bg-accent transition-colors"
          >
            <Pencil className="h-4 w-4" /> Edit
          </Link>
          <Can action="delete" module="anggota">
            <DeleteMemberButton slug={slug} memberId={memberId} memberName={row.name} />
          </Can>
        </div>
      </div>

      {/* ── Identitas Pribadi ── */}
      <Section title="Identitas Pribadi">
        <dl>
          <Row label="Nomor Stambuk" value={row.stambukNumber} />
          <Row label="NIK"           value={decryptPii(row.nik)} />
          <Row label="Jenis Kelamin" value={row.gender ? GENDER_LABEL[row.gender] : null} />
          <Row label="Tempat Lahir"  value={birthPlace} />
          <Row label="Tanggal Lahir" value={birthDateFormatted} />
          <Row label="Tahun Lulus Gontor" value={row.graduationYear?.toString()} />
          <Row label="Profesi"       value={row.professionName} />
          <Row label="PC IKPM Cabang" value={row.primaryCabangNama} />
        </dl>
      </Section>

      {/* ── Keanggotaan ── */}
      <Section title="Keanggotaan">
        <dl>
          <Row label="Status" value={headerBadgeLabel} />
          {isForumTenant && (
            <Row label="No. ID Forum" value={row.membershipNumber} />
          )}
          <Row label="Bergabung"     value={joinedAtFormatted} />
          <Row label="Didaftarkan via" value={row.registeredVia ?? undefined} />
        </dl>
      </Section>

      {/* ── Kontak ── */}
      {(row.phone || row.whatsapp || row.contactEmail || row.domicileStatus) && (
        <Section title="Kontak">
          <dl>
            <Row label="Telepon"  value={displayPhone(row.phone)} />
            <Row label="WhatsApp" value={displayPhone(row.whatsapp)} />
            <Row label="Email"    value={row.contactEmail} />
            {row.domicileStatus && (
              <Row label="Status Domisili" value={DOMICILE_LABEL[row.domicileStatus]} />
            )}
          </dl>
        </Section>
      )}

      {/* ── Alamat Rumah ── */}
      {(row.addrProvinceName || row.addrRegencyName || row.addrDetail || row.addrPostalCode) && (
        <Section title="Alamat Rumah">
          <dl>
            <Row label="Detail Alamat"  value={row.addrDetail} />
            {row.addrDistrictName && <Row label="Kecamatan"      value={row.addrDistrictName} />}
            {row.addrRegencyName  && <Row label="Kabupaten / Kota" value={row.addrRegencyName} />}
            {row.addrProvinceName && <Row label="Provinsi"        value={row.addrProvinceName} />}
            <Row label="Kode Pos"       value={row.addrPostalCode} />
          </dl>
        </Section>
      )}

      {/* ── Sosial Media ── */}
      {socialLinks.length > 0 && (
        <Section title="Sosial Media">
          <dl>
            {socialLinks.map((s) => (
              <Row key={s.label} label={s.label} value={s.value} />
            ))}
          </dl>
        </Section>
      )}

      {/* ── Riwayat Pendidikan (interaktif) ── */}
      <EducationSection lockVersion={lockVersion} memberId={memberId} slug={slug} educations={educations} />

      {/* ── Data Usaha (interaktif) — hilang kalau modul Usaha dimatikan admin ── */}
      {enabledModules.usaha && (
        <BusinessSection lockVersion={lockVersion}
          memberId={memberId}
          slug={slug}
          businesses={businesses as BizRow[]}
          taxonomyOverrides={taxonomyOverrides}
          moduleLabel={resolveEkosistemModuleLabel("usaha", moduleLabels)}
        />
      )}

      {/* ── Pesantren (interaktif) — hilang kalau modul Pesantren dimatikan admin ── */}
      {enabledModules.pesantren && (
        <PesantrenSection lockVersion={lockVersion}
          memberId={memberId}
          slug={slug}
          pesantrenList={pesantrenList}
          moduleLabel={resolveEkosistemModuleLabel("pesantren", moduleLabels)}
        />
      )}
    </div>
  );
}
