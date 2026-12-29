import { SusunanView, susunanMetadata } from "./view";

type Params = Promise<{ tenant: string }>;

export async function generateMetadata({ params }: { params: Params }) {
  return susunanMetadata((await params).tenant);
}

export default async function Page({ params }: { params: Params }) {
  return <SusunanView slug={(await params).tenant} />;
}
