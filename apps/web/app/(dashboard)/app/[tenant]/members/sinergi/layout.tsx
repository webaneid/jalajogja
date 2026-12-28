import { SectionTabs } from "@/components/members/section-tabs";

export default async function SinergiLayout({ params, children }: { params: Promise<{ tenant: string }>; children: React.ReactNode }) {
  const { tenant: slug } = await params;
  const base = `/app/${slug}/members/sinergi`;
  return (
    <>
      <SectionTabs tabs={[{ label: "Ringkasan", href: base }, { label: "Program", href: `${base}/program` }]} />
      {children}
    </>
  );
}
