import { notFound } from "next/navigation";
import { getCurrentSession } from "@/lib/tenant";
import { findStaffInvite } from "@/lib/officer-staff.server";
import { StaffInviteClient } from "./staff-invite-client";

export const metadata = { robots: { index: false, follow: false } };

export default async function StaffInvitePage({ params, searchParams }: {
  params: Promise<{ tenant: string }>; searchParams: Promise<{ token?: string }>;
}) {
  const { tenant: slug } = await params;
  const { token } = await searchParams;
  if (!token) notFound();

  const invite = await findStaffInvite(slug, token);
  const session = await getCurrentSession();

  return (
    <main className="mx-auto w-full max-w-md space-y-4 px-4 py-10">
      {!invite ? (
        <div className="rounded-lg border border-border p-5 text-sm">
          <h1 className="font-semibold">Undangan tidak berlaku</h1>
          <p className="mt-1 text-muted-foreground">Tautan sudah dipakai, kedaluwarsa, atau dibatalkan. Minta pengurus mengirim ulang.</p>
        </div>
      ) : (
        <>
          <div className="rounded-lg border border-border p-5 text-sm">
            <h1 className="text-base font-semibold">Undangan mengelola {invite.orgName}</h1>
            <p className="mt-2">{invite.name} · {invite.position}</p>
            <p className="text-muted-foreground">{invite.email}</p>
          </div>
          <StaffInviteClient
            slug={slug}
            token={token}
            email={invite.email}
            hasAccount={invite.hasAccount}
            isOwnAccount={!!session && session.user.id === invite.requiredUserId}
            blocked={invite.blocked}
            appUrl={process.env.NEXT_PUBLIC_APP_URL ?? "https://jalakarta.com"}
          />
        </>
      )}
    </main>
  );
}
