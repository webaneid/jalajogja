import { SusunanView, susunanMetadata } from "../view";

type Params = Promise<{ tenant: string; periode: string }>;

export async function generateMetadata({ params }: { params: Params }) {
  const { tenant, periode } = await params;
  return susunanMetadata(tenant, periode);
}

export default async function Page({ params }: { params: Params }) {
  const { tenant, periode } = await params;
  return <SusunanView slug={tenant} periode={periode} />;
}
