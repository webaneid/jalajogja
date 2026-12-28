import { SectionTabs } from "@/components/members/section-tabs";

export default async function PengaturanAnggotaLayout({ params, children }: { params: Promise<{ tenant: string }>; children: React.ReactNode }) {
  const { tenant: slug } = await params;
  const base = `/app/${slug}/members/pengaturan`;
  return (
    <>
      <SectionTabs tabs={[
        { label: "Pendaftaran",     href: base },
        { label: "Direktori",       href: `${base}/direktori` },
        { label: "Taksonomi Usaha", href: `${base}/taksonomi` },
      ]} />
      {children}
    </>
  );
}
