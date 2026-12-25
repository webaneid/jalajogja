import { redirect } from "next/navigation";
import { and, eq, ilike, inArray, isNotNull, or, sql } from "drizzle-orm";
import { db, members, contacts, user, tenants, tenantMemberships } from "@jalajogja/db";
import { getPlatformSession } from "@/lib/platform-auth";
import { displayPhone } from "@/lib/phone";
import { UnlinkAccountForm } from "@/components/members/unlink-account-form";
import { platformUnlinkAccountAction } from "./actions";

export default async function PlatformMembersPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const session = await getPlatformSession();
  if (!session) redirect("/platform/login");
  if (session.role === "staff") redirect("/platform/dashboard");

  const q = ((await searchParams).q ?? "").trim();
  const like = `%${q.replace(/[\\%_]/g, "\\$&")}%`;
  const rows = q.length < 3 ? [] : await db
    .select({
      id: members.id, name: members.name, stambuk: members.stambukNumber, number: members.memberNumber,
      loginEmail: user.email, phone: contacts.phone, whatsapp: contacts.whatsapp,
    })
    .from(members)
    .innerJoin(user, eq(user.id, members.betterAuthUserId))
    .leftJoin(contacts, eq(contacts.id, members.contactId))
    .where(and(isNotNull(members.betterAuthUserId), or(
      ilike(members.name, like), ilike(user.email, like), ilike(contacts.email, like),
      eq(members.stambukNumber, q), eq(members.memberNumber, q),
    )))
    .orderBy(sql`${members.name}`)
    .limit(20);

  const memberships = rows.length ? await db
    .select({ memberId: tenantMemberships.memberId, name: tenants.name })
    .from(tenantMemberships)
    .innerJoin(tenants, eq(tenants.id, tenantMemberships.tenantId))
    .where(inArray(tenantMemberships.memberId, rows.map((r) => r.id))) : [];

  return (
    <div className="max-w-3xl space-y-4">
      <div>
        <h1 className="text-xl font-bold">Akun Anggota</h1>
        <p className="text-sm text-muted-foreground">
          Cari anggota yang sudah berakun untuk melepas akun yang salah klaim.
        </p>
      </div>
      <form className="flex gap-2">
        <input name="q" defaultValue={q} minLength={3} placeholder="Nama, email, stambuk, atau nomor anggota"
          className="flex-1 rounded-md border border-border bg-background px-3 py-2 text-sm" />
        <button type="submit" className="btn btn-primary btn-sm">Cari</button>
      </form>
      {q.length >= 3 && !rows.length && <p className="text-sm text-muted-foreground">Tidak ditemukan anggota berakun.</p>}
      {rows.map((r) => (
        <div key={r.id} className="space-y-2 rounded-xl border border-border bg-card p-4 text-sm">
          <div>
            <p className="font-semibold">{r.name}</p>
            <p className="text-muted-foreground">
              Login: {r.loginEmail}
              {r.stambuk ? ` · Stambuk ${r.stambuk}` : ""}
              {r.number ? ` · No. ${r.number}` : ""}
            </p>
            <p className="text-muted-foreground">
              {memberships.filter((m) => m.memberId === r.id).map((m) => m.name).join(", ") || "Belum terdaftar di tenant mana pun"}
            </p>
          </div>
          <UnlinkAccountForm
            action={platformUnlinkAccountAction.bind(null, r.id)}
            memberName={r.name}
            loginEmail={r.loginEmail}
            phones={[r.phone, r.whatsapp].filter(Boolean).map((p) => displayPhone(p)).join(", ")}
          />
        </div>
      ))}
    </div>
  );
}
