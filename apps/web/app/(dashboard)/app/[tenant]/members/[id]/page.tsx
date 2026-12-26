import { ShowMapLock } from "@/components/maps/location-picker";
import { getPendingForTenant } from "@/lib/member-change.server";
import { waAppUrl } from "@/lib/wa-notify";
import { PendingChangeNotice } from "@/components/members/pending-change-notice";
import { getPesantrenRows, getProfessionalRows } from "@/lib/member-data/queries.server";
import { isSafeExternalUrl } from "@/lib/safe-url";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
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
  refProfessions,
  refIkpmCabang,
  refRegencies,
  refProvinces,
  refDistricts,
  createTenantDb,
  decryptPii,
} from "@jalajogja/db";
import { getTenantAccess } from "@/lib/tenant";
import { canEdit, hasReadAccess } from "@/lib/permissions";
import { getEnabledEkosistemModules, getEkosistemModuleLabels } from "@/lib/ekosistem-modules.server";
import { resolveEkosistemModuleLabel } from "@/lib/ekosistem-modules";
import { getTaxonomyOverrides } from "@/lib/taxonomy-overrides.server";
import { displayPhone }   from "@/lib/phone";
import { MEMBER_ELIGIBILITY_LABELS, checkMemberEligibility } from "@/lib/member-eligibility";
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
const VIA_LABEL: Record<string, string> = {
  admin: "Ditambahkan admin", self: "Daftar sendiri", import: "Import", invite: "Undangan",
  auto_marhalah: "Otomatis (angkatan)", auto_cabang: "Otomatis (cabang)", auto_pusat: "Otomatis (pusat)",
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

  const [row, educations, businesses, pesantrenList, enabledModules, taxonomyOverrides, moduleLabels, professionals] = await Promise.all([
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
        photoUrl:      members.photoUrl,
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
        latitude: bizAddresses.latitude,
        longitude: bizAddresses.longitude,
        showMap: memberBusinesses.showMap,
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
    getPesantrenRows(memberId),

    // Modul ekosistem aktif tenant ini — section Usaha/Pesantren hilang kalau dimatikan
    getEnabledEkosistemModules(createTenantDb(slug)),

    // Label Kategori/Sektor/Bidang Usaha custom tenant (docs/arsitektur-ekosistem.md § 10)
    getTaxonomyOverrides(createTenantDb(slug)),

    // Label custom nama modul "Usaha"/"Pesantren" (2026-08-07, /ekosistem/pengaturan)
    getEkosistemModuleLabels(createTenantDb(slug)),

    getProfessionalRows(memberId),
  ]);

  if (!row) notFound();

  const isForumTenant = access.tenant.tenantType === "forum";
  const hasAccount = !!row.betterAuthUserId;
  const forumStatus = row.forumStatus as ForumStatus | null;
  const showAccountBadge = shouldShowAccountBadge(isForumTenant, forumStatus, hasAccount);

  // "Data Belum Lengkap" (§ 8 docs/arsitektur-gabung-forum.md) — cabang/marhalah, murni label,
  // sama kondisi dengan yang dipakai /members (list).
  let missing: string[] = [];
  if (!isForumTenant && row.status === "active") {
    const eligibility = await checkMemberEligibility(memberId, []);
    missing = eligibility.missing.map((f) => MEMBER_ELIGIBILITY_LABELS[f]);
  }
  const showIncompleteBadge = missing.length > 0;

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

  const canChange = canEdit(access.tenantUser, "anggota");
  const changeRequest = await getPendingForTenant(access.tenant.id, memberId);
  const approvalUrl = changeRequest ? await waAppUrl(slug, "/akun/persetujuan") : "";
  // NIK utuh hanya untuk yang boleh mengubah data anggota
  const nik = decryptPii(row.nik);
  const nikShown = nik && !canChange ? `••••••••••••${nik.slice(-4)}` : nik;
  const editHref = (tab: string) => `/app/${slug}/members/${memberId}/edit?tab=${tab}`;
  const profesionalLabel = resolveEkosistemModuleLabel("profesional", moduleLabels);
  const tabs = [
    { id: "ringkasan", label: "Ringkasan" },
    { id: "pendidikan", label: `Pendidikan (${educations.length})` },
    enabledModules.usaha && { id: "usaha", label: `${resolveEkosistemModuleLabel("usaha", moduleLabels)} (${businesses.length})` },
    enabledModules.pesantren && { id: "pesantren", label: `${resolveEkosistemModuleLabel("pesantren", moduleLabels)} (${pesantrenList.length})` },
    enabledModules.profesional && { id: "profesional", label: `${profesionalLabel} (${professionals.length})` },
  ].filter((x): x is { id: string; label: string } => !!x);

  return (
    <div className="p-6 max-w-5xl mx-auto">
      {/* Breadcrumb */}
      <Link
        href={`/app/${slug}/members`}
        className="mb-4 flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
      >
        <ChevronLeft className="h-4 w-4" /> Daftar Anggota
      </Link>

      {/* Header */}
      <div className="mb-4 flex flex-wrap items-center gap-4 rounded-xl border border-border bg-card p-5">
        {row.photoUrl && isSafeExternalUrl(row.photoUrl) ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={row.photoUrl} alt={row.name} className="h-20 w-20 shrink-0 rounded-full border border-border object-cover" />
        ) : (
          <div className="flex h-20 w-20 shrink-0 items-center justify-center rounded-full bg-muted text-2xl font-semibold text-muted-foreground">
            {row.name.trim().charAt(0).toUpperCase()}
          </div>
        )}
        <div className="min-w-0 flex-1">
          <h1 className="text-2xl font-bold">{row.name}</h1>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${headerBadgeColor}`}>
              {headerBadgeLabel}
            </span>
            {showAccountBadge && (
              <span className="rounded-full bg-muted px-2 py-0.5 text-[10px] font-medium text-muted-foreground">
                Belum Klaim Akun
              </span>
            )}
            {(isForumTenant ? row.membershipNumber : row.memberNumber) && (
              <span className="font-mono text-xs text-muted-foreground">
                {isForumTenant ? row.membershipNumber : row.memberNumber}
              </span>
            )}
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {isForumTenant && canChange && (
            <ForumStatusActions slug={slug} memberId={memberId} forumStatus={forumStatus} />
          )}
          {canChange && (
            <Link
              href={`/app/${slug}/members/${memberId}/edit`}
              className="flex items-center gap-1.5 rounded-lg border border-border px-3 py-2 text-sm font-medium hover:bg-accent transition-colors"
            >
              <Pencil className="h-4 w-4" /> Edit
            </Link>
          )}
          <Can action="delete" module="anggota">
            <DeleteMemberButton slug={slug} memberId={memberId} memberName={row.name} />
          </Can>
        </div>
      </div>

      {changeRequest && (
        <PendingChangeNotice slug={slug} memberId={memberId} request={changeRequest} url={approvalUrl}
          phone={row.whatsapp || row.phone} canCancel={canChange} />
      )}

      {missing.length > 0 && (
        <div className="mb-4 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
          <span className="font-medium">Data belum lengkap:</span> {missing.join(", ")}
        </div>
      )}

      <Tabs defaultValue="ringkasan">
        <TabsList className="h-auto flex-wrap justify-start">
          {tabs.map((tab) => <TabsTrigger key={tab.id} value={tab.id}>{tab.label}</TabsTrigger>)}
        </TabsList>

        <TabsContent value="ringkasan" className="grid items-start gap-4 md:grid-cols-2 [&>section]:mb-0">
        {/* ── Identitas Pribadi ── */}
        <Section title="Identitas Pribadi">
          <dl>
            <Row label="Nomor Stambuk" value={row.stambukNumber} />
            <Row label="NIK"           value={nikShown} />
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
            <Row label="Didaftarkan via" value={row.registeredVia ? (VIA_LABEL[row.registeredVia] ?? row.registeredVia) : null} />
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
        </TabsContent>

        <TabsContent value="pendidikan">
          <EducationSection lockVersion={lockVersion} memberId={memberId} slug={slug} educations={educations} />
        </TabsContent>

        {enabledModules.usaha && (
          <TabsContent value="usaha">
            <ShowMapLock locked={hasAccount}><BusinessSection lockVersion={lockVersion}
              memberId={memberId}
              slug={slug}
              businesses={businesses as BizRow[]}
              taxonomyOverrides={taxonomyOverrides}
              moduleLabel={resolveEkosistemModuleLabel("usaha", moduleLabels)}
            /></ShowMapLock>
          </TabsContent>
        )}

        {enabledModules.pesantren && (
          <TabsContent value="pesantren">
            <ShowMapLock locked={hasAccount}><PesantrenSection lockVersion={lockVersion}
              memberId={memberId}
              slug={slug}
              pesantrenList={pesantrenList}
              moduleLabel={resolveEkosistemModuleLabel("pesantren", moduleLabels)}
            /></ShowMapLock>
          </TabsContent>
        )}

        {enabledModules.profesional && (
          <TabsContent value="profesional">
            <Section title={`Data ${profesionalLabel}`}>
              {professionals.length === 0 ? (
                <p className="text-sm text-muted-foreground">Belum ada data {profesionalLabel.toLowerCase()}.</p>
              ) : (
                <ul className="divide-y divide-border">
                  {professionals.map((p) => (
                    <li key={p.id} className="py-3">
                      <p className="text-sm font-semibold">{[p.title, p.professionType].filter(Boolean).join(" ")}</p>
                      <p className="text-xs text-muted-foreground">
                        {[p.professionCategory, p.specialization, p.institution, p.addressRegencyName ?? p.addressCountry].filter(Boolean).join(" · ")}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {[p.employmentType, p.position, p.educationLevel, p.teachingSubject,
                          p.offersService === null ? null : p.offersService ? "Membuka jasa" : "Tidak membuka jasa"].filter(Boolean).join(" · ")}
                      </p>
                      {p.description && <p className="mt-1 text-sm">{p.description}</p>}
                    </li>
                  ))}
                </ul>
              )}
              {canChange && (
                <Link href={editHref("profesional")} className="mt-3 inline-block text-sm font-medium text-primary hover:underline">
                  Tambah / ubah data {profesionalLabel.toLowerCase()}
                </Link>
              )}
            </Section>
          </TabsContent>
        )}
      </Tabs>
    </div>
  );
}
