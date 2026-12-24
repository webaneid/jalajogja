export const dynamic = "force-dynamic";
import { claimFromRequest, LOCK_LOST_MESSAGE } from "@/lib/member-lock.server";
import { NextRequest, NextResponse } from "next/server";
import { eq }                        from "drizzle-orm";
import { db, members, memberEducations, contacts, createTenantDb } from "@jalajogja/db";
import { auth }                      from "@/lib/auth";
import { notifyWa, waAppUrl }        from "@/lib/wa-notify";
import { saveEducations } from "@/lib/member-data/collections.server";

async function getSessionMember(req: NextRequest) {
  const session = await auth.api.getSession({ headers: req.headers });
  if (!session?.user?.id) return { error: "Login diperlukan.", status: 401 as const, member: null };
  const member = await db.query.members.findFirst({
    where: eq(members.betterAuthUserId, session.user.id),
    columns: { id: true },
  });
  if (!member) return { error: "Bukan anggota IKPM.", status: 403 as const, member: null };
  return { error: null, status: 200 as const, member };
}

// ── GET /api/akun/member-education ───────────────────────────────────────────
export async function GET(req: NextRequest) {
  const { error, status, member } = await getSessionMember(req);
  if (error || !member) return NextResponse.json({ error }, { status });

  const rows = await db
    .select({
      id:              memberEducations.id,
      level:           memberEducations.level,
      institutionName: memberEducations.institutionName,
      major:           memberEducations.major,
      startYear:       memberEducations.startYear,
      endYear:         memberEducations.endYear,
      isGontor:        memberEducations.isGontor,
      gontorCampus:    memberEducations.gontorCampus,
    })
    .from(memberEducations)
    .where(eq(memberEducations.memberId, member.id))
    .orderBy(memberEducations.startYear);

  return NextResponse.json({ success: true, data: rows });
}

// ── POST /api/akun/member-education — replace-all ─────────────────────────────
export async function POST(req: NextRequest) {
  const { error, status, member } = await getSessionMember(req);
  if (error || !member) return NextResponse.json({ error }, { status });

  const body = await req.json() as {
    slug?:    string;   // tenant tempat wizard diisi — untuk WA gateway member_welcome
    entries: {
      id?:             string;
      level:           string;
      institutionName: string;
      major?:          string | null;
      startYear?:      number | null;
      endYear?:        number | null;
      isGontor:        boolean;
      gontorCampus?:   string | null;
    }[];
  };

  if (!Array.isArray(body.entries) || body.entries.length > 50)
    return NextResponse.json({ error: "Data tidak valid." }, { status: 400 });

  if (!(await claimFromRequest(req, member.id)))
    return NextResponse.json({ error: LOCK_LOST_MESSAGE }, { status: 423 });

  try {
    const ids = await saveEducations(member.id, body.entries);

    // Kirim WA "Selamat Datang" — sekali seumur hidup, saat wizard 3-step /akun/lengkapi
    // pertama kali selesai (step ini adalah step terakhir). Idempotent via welcomeSentAt.
    if (body.slug) {
      const [memberRow] = await db
        .select({
          name:          members.name,
          memberNumber:  members.memberNumber,
          contactId:     members.contactId,
          welcomeSentAt: members.welcomeSentAt,
        })
        .from(members)
        .where(eq(members.id, member.id))
        .limit(1);

      if (memberRow && !memberRow.welcomeSentAt && memberRow.contactId) {
        const [contact] = await db
          .select({ phone: contacts.phone, whatsapp: contacts.whatsapp, email: contacts.email })
          .from(contacts)
          .where(eq(contacts.id, memberRow.contactId))
          .limit(1);
        const phone = contact?.whatsapp || contact?.phone || null;
        const email = contact?.email || null;

        if (phone || email) {
          const tenantDb = createTenantDb(body.slug);
          void (async () => {
            const profileUrl = await waAppUrl(body.slug!, "/akun");
            void notifyWa({
              slug: body.slug!, tenantDb, event: "member_welcome",
              phone,
              email,
              vars: {
                name:         memberRow.name,
                memberNumber: memberRow.memberNumber ?? "-",
                profileUrl,
              },
            });
          })();
          await db.update(members)
            .set({ welcomeSentAt: new Date(), welcomeSentTenantSlug: body.slug })
            .where(eq(members.id, member.id));
        }
      }
    }

    return NextResponse.json({ success: true, ids });
  } catch (err) {
    console.error("[POST /api/akun/member-education]", err);
    return NextResponse.json({ error: "Gagal menyimpan." }, { status: 500 });
  }
}
