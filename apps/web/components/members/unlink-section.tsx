import { eq } from "drizzle-orm";
import { db, members, contacts, user } from "@jalajogja/db";
import { canTenantUnlink } from "@/lib/member-unlink.server";
import { displayPhone } from "@/lib/phone";
import { unlinkMemberAccountAction } from "@/app/(dashboard)/app/[tenant]/members/actions";
import { UnlinkAccountForm } from "./unlink-account-form";

/** Di halaman edit anggota. PEMANGGIL wajib sudah memeriksa canManageMembership. */
export async function UnlinkSection({ slug, tenantId, memberId, actorUserId }: {
  slug: string; tenantId: string; memberId: string; actorUserId: string;
}) {
  const allowed = await canTenantUnlink(tenantId, memberId, actorUserId);
  const [row] = allowed
    ? await db.select({ name: members.name, loginEmail: user.email, phone: contacts.phone, whatsapp: contacts.whatsapp })
        .from(members)
        .innerJoin(user, eq(user.id, members.betterAuthUserId))
        .leftJoin(contacts, eq(contacts.id, members.contactId))
        .where(eq(members.id, memberId)).limit(1)
    : [];

  return (
    <section className="mt-4 rounded-xl border border-border bg-card p-5">
      <h2 className="text-sm font-semibold">Akun dipakai orang yang salah?</h2>
      <p className="mb-3 mt-1 text-sm text-muted-foreground">
        {allowed
          ? "Lepas akunnya, lalu isi email pemilik yang benar supaya ia bisa Daftar dengan Google."
          : "Akun ini tidak bisa dilepas dari sini: sudah punya password, terhubung dengan organisasi lain, atau punya tugas khusus. Pemilik yang sah bisa memakai Lupa password."}
      </p>
      {row && (
        <UnlinkAccountForm
          action={unlinkMemberAccountAction.bind(null, slug, memberId)}
          memberName={row.name}
          loginEmail={row.loginEmail}
          phones={[row.phone, row.whatsapp].filter(Boolean).map((p) => displayPhone(p)).join(", ")}
        />
      )}
    </section>
  );
}
