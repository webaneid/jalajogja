"use client";

import { Can } from "@/components/dashboard/permission-context";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { ResponsiveTable } from "@/components/ui/responsive-table";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Plus, MoreHorizontal, Pencil, Trash2, Eye, EyeOff, Search, BarChart2 } from "lucide-react";
import { deletePostAction, updatePostStatusAction } from "@/app/(dashboard)/app/[tenant]/website/actions";
import type { ContentStatus } from "@jalajogja/db";

// ── Types ─────────────────────────────────────────────────────────────────────

type Post = {
  id: string;
  title: string;
  slug: string;
  status: ContentStatus;
  viewCount: number;
  publishedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
};

// ── CreateButton ──────────────────────────────────────────────────────────────

export function CreateButton({ slug }: { slug: string }) {
  const router = useRouter();

  return (
    <Button onClick={() => router.push(`/app/${slug}/website/posts/new`)} className="gap-2">
      <Plus className="h-4 w-4" />
      Post Baru
    </Button>
  );
}

// ── SearchInput ───────────────────────────────────────────────────────────────

export function SearchInput({
  slug,
  status,
  defaultValue,
}: {
  slug: string;
  status?: string;
  defaultValue?: string;
}) {
  const router = useRouter();

  function handleSearch(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const q = (e.currentTarget.elements.namedItem("q") as HTMLInputElement).value;
    const params = new URLSearchParams();
    if (status) params.set("status", status);
    if (q.trim()) params.set("q", q.trim());
    router.push(`/app/${slug}/website/posts?${params.toString()}`);
  }

  return (
    <form onSubmit={handleSearch} className="flex gap-2">
      <div className="relative">
        <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
        <Input
          name="q"
          placeholder="Cari post..."
          defaultValue={defaultValue}
          className="pl-8 w-52"
        />
      </div>
    </form>
  );
}

// ── RowActions (internal) ─────────────────────────────────────────────────────

function RowActions({ post, slug }: { post: Post; slug: string }) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [showDelete, setShowDelete] = useState(false);

  function handleDelete() {
    startTransition(async () => {
      const res = await deletePostAction(slug, post.id);
      if (!res.success) alert(res.error);
      setShowDelete(false);
    });
  }

  function handleTogglePublish() {
    const newStatus: ContentStatus =
      post.status === "published" ? "draft" : "published";
    startTransition(async () => {
      const res = await updatePostStatusAction(slug, post.id, newStatus);
      if (!res.success) alert(res.error);
    });
  }

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" size="icon" className="h-8 w-8" disabled={isPending}>
            <MoreHorizontal className="h-4 w-4" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem onClick={() => router.push(`/app/${slug}/website/posts/${post.id}/edit`)}>
            <Pencil className="mr-2 h-4 w-4" />
            Edit
          </DropdownMenuItem>
          <DropdownMenuItem onClick={handleTogglePublish}>
            {post.status === "published" ? (
              <><EyeOff className="mr-2 h-4 w-4" /> Unpublish</>
            ) : (
              <><Eye className="mr-2 h-4 w-4" /> Publish</>
            )}
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <Can action="delete" module="website">
            <DropdownMenuItem
              className="text-destructive focus:text-destructive"
              onClick={() => setShowDelete(true)}
            >
              <Trash2 className="mr-2 h-4 w-4" />
              Hapus
            </DropdownMenuItem>
          </Can>
        </DropdownMenuContent>
      </DropdownMenu>

      <AlertDialog open={showDelete} onOpenChange={setShowDelete}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Hapus post?</AlertDialogTitle>
            <AlertDialogDescription>
              &ldquo;{post.title}&rdquo; akan dihapus permanen. Aksi ini tidak bisa dibatalkan.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Batal</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDelete}
              disabled={isPending}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {isPending ? "Menghapus..." : "Hapus"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}

// ── StatusBadge (internal) ────────────────────────────────────────────────────

function StatusBadge({ status }: { status: ContentStatus }) {
  const map: Record<ContentStatus, { label: string; variant: "default" | "secondary" | "outline" }> = {
    published: { label: "Terbit",   variant: "default" },
    draft:     { label: "Draft",    variant: "secondary" },
    archived:  { label: "Arsip",    variant: "outline" },
  };
  const { label, variant } = map[status] ?? { label: status, variant: "outline" };
  return <Badge variant={variant}>{label}</Badge>;
}

// ── PostsTable ────────────────────────────────────────────────────────────────

export function PostsTable({
  posts,
  slug,
  page,
  totalPages,
}: {
  posts: Post[];
  slug: string;
  page: number;
  totalPages: number;
}) {
  const router = useRouter();

  return (
    <div className="space-y-4">
      <ResponsiveTable
        rows={posts} rowKey={(p) => p.id} href={(p) => `/app/${slug}/website/posts/${p.id}/edit`}
        empty={<>Belum ada post. Klik &ldquo;Post Baru&rdquo; untuk mulai menulis.</>}
        columns={[
          { key: "title", header: "Judul", card: "title", className: "min-w-56", cell: (p) => (
            <>
              <span className="font-medium">{p.title}</span>
              <p className="mt-0.5 font-mono text-xs font-normal text-muted-foreground">/{p.slug}</p>
            </>
          ) },
          { key: "status", header: "Status", cell: (p) => <StatusBadge status={p.status} /> },
          { key: "views", header: "Dilihat", cell: (p) => (
            <span className="flex items-center gap-1 text-muted-foreground"><BarChart2 className="h-3.5 w-3.5" />{p.viewCount.toLocaleString("id-ID")}</span>
          ) },
          { key: "updated", header: "Diperbarui", className: "whitespace-nowrap", cell: (p) => (
            <span className="text-muted-foreground">{p.updatedAt.toLocaleDateString("id-ID", { day: "2-digit", month: "short", year: "numeric" })}</span>
          ) },
          { key: "actions", header: "", card: "actions", cell: (p) => <div className="flex justify-end"><RowActions post={p} slug={slug} /></div> },
        ]}
      />

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between text-sm text-muted-foreground">
          <span>Halaman {page} dari {totalPages}</span>
          <div className="flex gap-2">
            {page > 1 && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => router.push(`/app/${slug}/website/posts?page=${page - 1}`)}
              >
                Sebelumnya
              </Button>
            )}
            {page < totalPages && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => router.push(`/app/${slug}/website/posts?page=${page + 1}`)}
              >
                Berikutnya
              </Button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
