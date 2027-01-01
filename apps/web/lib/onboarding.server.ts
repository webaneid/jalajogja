import "server-only";

// Satu sumber "langkah pendaftaran" untuk kartu /akun dan popup. docs/rencana-panduan-pendaftaran.md
import { and, eq } from "drizzle-orm";
import { db, tenants, tenantMemberships, createTenantDb, getSetting, upsertSetting } from "@jalajogja/db";
import { checkMemberEligibility } from "@/lib/member-eligibility";
import { enabledModuleList, resolveEkosistemModuleLabel, type EkosistemModule } from "@/lib/ekosistem-modules";
import { getEnabledEkosistemModules, getEkosistemModuleLabels } from "@/lib/ekosistem-modules.server";
import { resolveForumJoinProgress } from "@/lib/forum-join-progress.server";
import { joinWording } from "@/lib/membership-config";
import type { MembershipConfigData } from "@/app/(dashboard)/app/[tenant]/settings/actions";
import type { Onboarding, OnboardingAction, OnboardingStep } from "@/lib/onboarding";

// Grup "forum" sudah diizinkan constraint tabel settings (tanpa migration); key diberi awalan
const intentKey = (memberId: string) => `forum_intent:${memberId}`;

type Intent = { at: string; declined?: boolean };

const getIntent = (tenantDb: ReturnType<typeof createTenantDb>, memberId: string) =>
  getSetting<Intent>(tenantDb, intentKey(memberId), "forum");

/** "Tidak mau gabung": popup berhenti. Daftar di forum itu atau membuka /gabung membatalkannya. */
export async function recordForumDecline(slug: string, memberId: string): Promise<void> {
  const [tenant] = await db.select({ type: tenants.tenantType }).from(tenants)
    .where(and(eq(tenants.slug, slug), eq(tenants.isActive, true))).limit(1);
  if (tenant?.type !== "forum") return;
  await upsertSetting(createTenantDb(slug), intentKey(memberId), "forum", { at: new Date().toISOString(), declined: true });
}

export async function hasDeclinedForum(slug: string, memberId: string): Promise<boolean> {
  return !!(await getIntent(createTenantDb(slug), memberId))?.declined;
}

/** Tandai anggota sebagai calon forum (daftar lewat forum / klik Gabung). Bukan keanggotaan. */
export async function recordForumIntent(slug: string, memberId: string): Promise<void> {
  try {
    const tenantDb = createTenantDb(slug);
    const intent = await getIntent(tenantDb, memberId);
    if (intent && !intent.declined) return;
    await upsertSetting(tenantDb, intentKey(memberId), "forum", { at: new Date().toISOString() });
  } catch (err) {
    console.error("[recordForumIntent]", err);
  }
}

/**
 * Mengisi data diri di forum saat datanya belum lengkap = sedang mendaftar di sana. Yang datanya sudah lengkap
 * (hanya mengoreksi profil) tidak ditandai, supaya tidak kena popup wajib. Slug dari klien: dicek ke DB dulu.
 */
export async function recordForumIntentOnDataEntry(slug: string, memberId: string): Promise<void> {
  const [tenant] = await db.select({ type: tenants.tenantType }).from(tenants)
    .where(and(eq(tenants.slug, slug), eq(tenants.isActive, true))).limit(1);
  if (tenant?.type !== "forum") return;
  if ((await checkMemberEligibility(memberId, [])).eligible) return;
  if (await hasDeclinedForum(slug, memberId)) return;   // menyimpan data bukan berarti berubah pikiran
  await recordForumIntent(slug, memberId);
}

const DIRECTORY_CHOICE: Record<EkosistemModule, string> = {
  profesional: "Saya profesional, ASN, pegawai, atau pendidik",
  usaha:       "Saya memiliki usaha",
  pesantren:   "Saya memiliki lembaga pendidikan/kursus",
};

/** null = bukan urusan tenant ini (mampir di cabang/angkatan, ditangguhkan, ditolak). */
export async function getOnboarding(slug: string, memberId: string): Promise<Onboarding | null> {
  const [tenant] = await db
    .select({ id: tenants.id, name: tenants.name, type: tenants.tenantType })
    .from(tenants)
    .where(and(eq(tenants.slug, slug), eq(tenants.isActive, true)))
    .limit(1);
  if (!tenant) return null;

  const isForum  = tenant.type === "forum";
  const tenantDb = createTenantDb(slug);
  const [row] = await db
    .select({ forumStatus: tenantMemberships.forumStatus })
    .from(tenantMemberships)
    .where(and(eq(tenantMemberships.tenantId, tenant.id), eq(tenantMemberships.memberId, memberId)))
    .limit(1);

  if (!isForum && !row) return null;
  if (row?.forumStatus === "suspended" || row?.forumStatus === "rejected") return null;
  // Forum: belum mendaftar = hanya mampir, tetap diarahkan tetapi popupnya bisa ditutup
  const intent    = await getIntent(tenantDb, memberId);
  const declined  = isForum && !!intent?.declined;
  const applicant = !!row || (!!intent && !declined);

  const modulesConfig = await getEnabledEkosistemModules(tenantDb);
  const modules       = enabledModuleList(modulesConfig);
  const labels        = await getEkosistemModuleLabels(tenantDb);

  // Urutan penting: progres forum bisa mengaktifkan keanggotaan (pembayaran lunas + data lengkap)
  const progress = isForum
    ? await resolveForumJoinProgress({ slug, tenantId: tenant.id, tenantDb, memberId, enabledModules: modulesConfig })
    : null;
  const eligibility = await checkMemberEligibility(memberId, modules);

  const coreDone = eligibility.missing.every((f) => f === "directory");
  const dirDone  = !eligibility.missing.includes("directory");
  const active   = progress?.stage === "active";

  const moduleName = (m: EkosistemModule) => resolveEkosistemModuleLabel(m, labels);
  const dirNames   = modules.map(moduleName).join(" / ");

  const steps: OnboardingStep[] = [{ key: "account", label: "Buat akun", done: true }];
  steps.push({ key: "data", label: "Data diri", done: coreDone });
  if (modules.length) {
    steps.push({ key: "directory", label: `Data ${dirNames}`, done: dirDone, optional: !isForum });
  }

  let config: MembershipConfigData | null | undefined = null;
  if (isForum) {
    config = await getSetting<MembershipConfigData>(tenantDb, "membership_config", "forum");
    const joined = active || progress?.stage === "awaiting_approval";
    steps.push({ key: "join", label: joinWording(config ?? null).step, done: joined });
    if (config?.requireApproval) steps.push({ key: "approval", label: "Persetujuan pengurus", done: active });
  }

  // Langkah sekarang = yang pertama belum selesai. Forum: invoice yang sudah dibuat didahulukan.
  let current = steps.find((s) => !s.done)?.key ?? null;
  if (progress && (progress.stage === "pay_invoice" || progress.stage === "awaiting_confirmation")) current = "join";
  if (progress?.stage === "awaiting_approval") current = "approval";

  let title = "";
  let text  = "";
  let actions: OnboardingAction[] = [];

  if (current === "data") {
    title   = "Lengkapi data diri Anda";
    text    = "Isi identitas, kontak, dan alamat. Ini syarat keanggotaan.";
    actions = [{ label: "Isi Data Diri", href: "/akun/lengkapi" }];
  } else if (current === "directory") {
    const started = eligibility.directoryIncompleteModule;
    const pick    = modules.length > 1 ? " Cukup pilih satu yang sesuai dengan Anda." : "";
    title = started ? `Lengkapi Data ${moduleName(started)}` : `Isi Data ${dirNames}`;
    text  = active
      ? `Anda sudah menjadi anggota ${tenant.name}. Lengkapi data ini agar keanggotaan Anda tercatat dengan benar.${pick}`
      : isForum
      ? `Wajib diisi sebelum bergabung.${pick}`
      : `Data diri Anda sudah lengkap. Kami menyarankan mengisi ini juga${modules.length > 1 ? ", cukup satu yang sesuai dengan Anda" : ""}.`;
    actions = started
      ? [{ label: `Lengkapi Data ${moduleName(started)}`, href: `/akun/${started}` }]
      : modules.map((m) => ({
          label: modules.length > 1 && !labels[m] ? DIRECTORY_CHOICE[m] : `Isi Data ${moduleName(m)}`,
          href:  `/akun/${m}`,
        }));
  } else if (current === "join") {
    const { tagihan } = joinWording(config ?? null);
    if (progress?.stage === "pay_invoice" && progress.invoiceId) {
      title   = `Selesaikan ${tagihan}`;
      text    = `Keanggotaan ${tenant.name} aktif setelah ${tagihan} dikonfirmasi.`;
      actions = [{ label: "Lihat Tagihan", href: `/invoice/${progress.invoiceId}` }];
    } else if (progress?.stage === "awaiting_confirmation") {
      title = `Menunggu konfirmasi ${tagihan}`;
      text  = "Bukti transfer sudah kami terima. Tidak ada yang perlu Anda lakukan.";
    } else {
      title   = `Gabung ${tenant.name}`;
      text    = "Semua data sudah lengkap. Tinggal satu langkah lagi.";
      actions = [{ label: "Lanjut Gabung", href: "/gabung" }];
    }
  } else if (current === "approval") {
    title = "Menunggu persetujuan pengurus";
    text  = "Pendaftaran Anda sudah lengkap. Anda akan diberi kabar begitu disetujui.";
  }

  return {
    tenantName: tenant.name,
    // Forum: syarat sah bagi pendaftar, tidak bisa dilewati — kecuali sudah jadi anggota, sudah menolak,
    // atau sedang menunggu pihak lain (tidak ada yang bisa dikerjakan, jangan halangi belanja)
    mandatory: isForum && applicant && !active && !declined && actions.length > 0,
    canDecline: isForum && !active && !declined && actions.length > 0,
    declined,
    member: active,
    applicant,
    steps, current, title, text, actions,
  };
}
