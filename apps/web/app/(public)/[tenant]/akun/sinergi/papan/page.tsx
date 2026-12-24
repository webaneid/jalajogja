import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { after } from "next/server";
import { Mail, MessageCircle, Phone } from "lucide-react";
import { auth } from "@/lib/auth";
import { getAkunIdentity } from "@/lib/akun-identity";
import { resolveBaseUrl } from "@/lib/resolve-base-url";
import { displayPhone, toWaDigits } from "@/lib/phone";
import { getBoardTenant } from "@/lib/need-board-tenant.server";
import { getContactOptions, getOfferedTerms, getSeen, isBoardMember, listPosts, markSeen, type BoardPost } from "@/lib/need-board.server";
import { NewPostForm, PostActions } from "./board-client";

export const dynamic = "force-dynamic";

const tanggal = (v: string) => new Date(v).toLocaleDateString("id-ID", { day: "numeric", month: "short" });

export default async function PapanPage({ params }: { params: Promise<{ tenant: string }> }) {
  const { tenant: slug } = await params;
  const baseUrl = await resolveBaseUrl(slug);
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user) redirect(`${baseUrl}/login?redirect=${baseUrl}/akun/sinergi/papan`);

  const identity = await getAkunIdentity(session.user.id);
  const tenant = await getBoardTenant(slug);
  const memberId = identity?.type === "member" ? identity.memberId : null;
  if (!tenant || !memberId || !(await isBoardMember(tenant.id, memberId))) {
    return <p className="rounded-xl border border-border p-4 text-sm text-muted-foreground">Papan kebutuhan hanya untuk anggota organisasi ini.</p>;
  }

  const [posts, contacts, offers, seen] = await Promise.all([
    listPosts(tenant.id, memberId), getContactOptions(memberId), getOfferedTerms(memberId), getSeen(tenant.id, memberId),
  ]);
  after(() => markSeen(tenant.id, memberId, "board").catch((err) => console.error("[papan] markSeen", err)));

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-bold">Papan Kebutuhan</h1>
        <p className="text-sm text-muted-foreground">
          Tulis yang sedang Anda cari. Kalau Anda bisa membantu kiriman orang lain, hubungi langsung.{" "}
          <a className="underline" href={`${baseUrl}/akun/sinergi`}>Kembali ke Sinergi</a>
        </p>
      </div>

      <NewPostForm slug={slug} contacts={contacts} profileHref={`${baseUrl}/akun/lengkapi`} />

      {posts.length === 0 && <p className="rounded-xl border border-border p-4 text-sm text-muted-foreground">Belum ada kiriman.</p>}
      {posts.map((p) => (
        <PostCard key={p.id} slug={slug} post={p}
          matches={!p.mine && p.terms.some((t) => offers.has(t.toLowerCase()))}
          fresh={!p.mine && new Date(p.createdAt) > seen.board} />
      ))}
    </div>
  );
}

function PostCard({ slug, post: p, matches, fresh }: { slug: string; post: BoardPost; matches: boolean; fresh: boolean }) {
  const closed = p.status !== "active" || p.expired;
  return (
    <article className="space-y-2 rounded-xl border border-border bg-background p-4">
      <div>
        <p className="font-medium">
          {p.title}
          {fresh && <span className="ml-2 rounded-full bg-primary px-2 py-0.5 text-[10px] text-primary-foreground">Baru</span>}
        </p>
        <p className="text-xs text-muted-foreground">
          {p.mine ? "Kiriman Anda" : p.ownerName}{p.year ? ` · Angkatan ${p.year}` : ""} · {tanggal(p.createdAt)}
          {p.mine && (p.status === "removed" ? " · Diturunkan pengurus" : closed ? " · Tidak tayang" : ` · Tayang sampai ${tanggal(p.expiresAt)}`)}
        </p>
      </div>
      <p className="text-sm">
        Mencari: <span className="font-medium">{p.terms.join(", ")}</span>
        {matches && <span className="ml-1 text-xs font-medium text-primary">(cocok dengan yang Anda sediakan)</span>}
      </p>
      {p.body && <p className="whitespace-pre-line break-words text-sm text-muted-foreground">{p.body}</p>}
      {!p.mine && (
        <div className="flex flex-wrap gap-2">
          {p.whatsapp && (
            <a className="btn btn-outline-primary btn-xs" target="_blank" rel="noopener noreferrer" href={`https://wa.me/${toWaDigits(p.whatsapp)}`}>
              <MessageCircle className="h-3 w-3" /> WhatsApp
            </a>
          )}
          {p.phone && <a className="btn btn-outline-dark btn-xs" href={`tel:${p.phone}`}><Phone className="h-3 w-3" /> {displayPhone(p.phone)}</a>}
          {p.email && <a className="btn btn-outline-dark btn-xs" href={`mailto:${p.email}`}><Mail className="h-3 w-3" /> Email</a>}
        </div>
      )}
      <PostActions slug={slug} postId={p.id} mine={p.mine} closed={closed} removed={p.status === "removed"} reported={p.reportedByMe} />
    </article>
  );
}
