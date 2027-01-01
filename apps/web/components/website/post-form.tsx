"use client";

import { useState, useTransition, useRef } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Popover,
  PopoverAnchor,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
} from "@/components/ui/command";
import { TiptapEditor } from "@/components/editor/tiptap-editor";
import { SeoPanel } from "@/components/seo/seo-panel";
import { MediaPicker, type MediaItem } from "@/components/media/media-picker";
import { AuthorPicker } from "@/components/website/author-picker";
import {
  updatePostAction,
  createPostAction,
  createCategoryAction,
  createTagAction,
} from "@/app/(dashboard)/app/[tenant]/website/actions";
import type { PostFormData } from "@/app/(dashboard)/app/[tenant]/website/actions";
import { saveAnnouncementAction } from "@/app/(dashboard)/app/[tenant]/pengumuman/actions";
import type { AnnouncementAudience, AnnouncementUrgency } from "@jalajogja/db";
import { OrgTargetPicker } from "@/components/announcements/org-target-picker";
import type { OrgTarget } from "@/lib/org-audience";
import type { SeoValues } from "@/components/seo/seo-panel";
import type { ContentStatus } from "@jalajogja/db";
import { generateSlug } from "@/lib/seo";
import {
  Globe, Save, Eye, EyeOff, ImagePlus, X, RefreshCw, Archive,
  ChevronsUpDown, Check, Plus,
} from "lucide-react";
import { CanSave } from "@/components/dashboard/permission-context";

// ── Types ─────────────────────────────────────────────────────────────────────

type Category = { id: string; name: string; slug: string };
type Tag      = { id: string; name: string; slug: string };

export type PostFormProps = {
  slug: string;
  postId: string | null; // null = create mode (belum tersimpan di DB)
  // Nama pengurus yang jadi default byline kalau field Penulis tidak diisi — untuk create-mode
  // ini nama yang sedang login, untuk edit-mode ini nama pembuat draft asli (post.authorId).
  // null kalau tidak bisa diresolve (data lama, akun terhapus, dst).
  currentUserName?: string | null;
  initialData: {
    title:       string;
    postSlug:    string;
    excerpt:     string;
    content:     string | null;
    status:      ContentStatus;
    publishedAt: string | null;
    categoryId:  string | null;
    tagIds:      string[];
    coverId:     string | null;
    coverUrl?:   string | null;
    isFeatured:  boolean;
    displayAuthorId?: string | null;
    editorId?:        string | null;
    seo: SeoValues;
  };
  categories: Category[];
  tags:       Tag[];
  // Diisi = formulir yang SAMA dipakai untuk modul Pengumuman (docs/rencana-pengumuman.md):
  // bagian khusus berita (kategori, tag, penulis, unggulan, SEO) diganti sasaran, urgensi, batas berlaku.
  announcement?: {
    audience:  AnnouncementAudience;
    urgency:   AnnouncementUrgency;
    expiresOn: string | null;   // ISO
    canUrgent: boolean;
    // Diisi hanya untuk IKPM Pusat: sasaran "Organisasi"
    orgs?:      { value: string; label: string }[];
    orgTarget?: OrgTarget | null;
  };
};

// ── StatusBadge ───────────────────────────────────────────────────────────────

function StatusBadge({ status }: { status: ContentStatus }) {
  const map: Record<ContentStatus, { label: string; variant: "default" | "secondary" | "outline" }> = {
    published: { label: "Terbit",   variant: "default" },
    draft:     { label: "Draft",    variant: "secondary" },
    archived:  { label: "Arsip",    variant: "outline" },
  };
  const { label, variant } = map[status] ?? { label: status, variant: "outline" };
  return <Badge variant={variant}>{label}</Badge>;
}

function SidebarLabel({ children }: { children: React.ReactNode }) {
  return (
    <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">
      {children}
    </p>
  );
}

// ── CategoryCombobox ──────────────────────────────────────────────────────────

function CategoryCombobox({
  slug,
  allCategories,
  value,
  onChange,
}: {
  slug: string;
  allCategories: Category[];
  value: string;        // "" = tanpa kategori
  onChange: (id: string) => void;
}) {
  const [open, setOpen]           = useState(false);
  const [localCats, setLocalCats] = useState<Category[]>(allCategories);
  const [adding, setAdding]       = useState(false);
  const [newName, setNewName]     = useState("");
  const [createError, setCreateError] = useState("");
  const [isCreating, startCreate] = useTransition();

  const selected = localCats.find((c) => c.id === value);

  function closeAdding() {
    setAdding(false);
    setNewName("");
    setCreateError("");
  }

  function handleCreate() {
    const name = newName.trim();
    if (!name) return;
    setCreateError("");
    startCreate(async () => {
      const res = await createCategoryAction(slug, { name });
      if (!res.success) { setCreateError(res.error); return; }
      const newCat: Category = {
        id:   res.data.categoryId,
        name,
        slug: generateSlug(name),
      };
      setLocalCats((prev) => [...prev, newCat]);
      onChange(res.data.categoryId);
      closeAdding();
      setOpen(false);
    });
  }

  return (
    <Popover
      open={open}
      onOpenChange={(v) => {
        setOpen(v);
        if (!v) closeAdding();
      }}
    >
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          role="combobox"
          aria-expanded={open}
          className="w-full justify-between h-8 text-sm font-normal"
        >
          {selected
            ? selected.name
            : <span className="text-muted-foreground">Pilih kategori...</span>
          }
          <ChevronsUpDown className="ml-auto h-3.5 w-3.5 shrink-0 opacity-50" />
        </Button>
      </PopoverTrigger>

      <PopoverContent className="w-56 p-0" align="start">
        <Command>
          <CommandInput placeholder="Cari kategori..." className="h-8 text-sm" />
          <CommandList>
            <CommandEmpty className="py-3 text-xs text-center">
              Tidak ditemukan.
            </CommandEmpty>
            <CommandGroup>
              {/* Opsi "tanpa kategori" */}
              <CommandItem
                value="__none__"
                onSelect={() => { onChange(""); setOpen(false); }}
              >
                <span className="text-muted-foreground italic text-xs">Tanpa kategori</span>
                {!value && <Check className="ml-auto h-3.5 w-3.5" />}
              </CommandItem>

              {localCats.map((cat) => (
                <CommandItem
                  key={cat.id}
                  value={cat.name}
                  onSelect={() => {
                    onChange(value === cat.id ? "" : cat.id);
                    setOpen(false);
                  }}
                >
                  {cat.name}
                  {cat.id === value && <Check className="ml-auto h-3.5 w-3.5" />}
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>

          {/* Inline form tambah kategori */}
          <div className="border-t p-1">
            {adding ? (
              <div className="space-y-1.5 p-1">
                <Input
                  autoFocus
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") { e.preventDefault(); handleCreate(); }
                    if (e.key === "Escape") closeAdding();
                  }}
                  placeholder="Nama kategori baru..."
                  className="h-7 text-xs"
                  disabled={isCreating}
                />
                {createError && (
                  <p className="text-xs text-destructive px-1">{createError}</p>
                )}
                <div className="flex gap-1">
                  <Button
                    size="sm"
                    className="h-6 text-xs flex-1"
                    onClick={handleCreate}
                    disabled={isCreating || !newName.trim()}
                  >
                    {isCreating ? "Membuat..." : "Buat"}
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    className="h-6 text-xs"
                    onClick={closeAdding}
                    disabled={isCreating}
                  >
                    Batal
                  </Button>
                </div>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setAdding(true)}
                className="flex w-full items-center gap-1.5 rounded-sm px-2 py-1.5 text-xs text-muted-foreground hover:text-foreground hover:bg-accent transition-colors"
              >
                <Plus className="h-3.5 w-3.5" />
                Tambah kategori baru
              </button>
            )}
          </div>
        </Command>
      </PopoverContent>
    </Popover>
  );
}

// ── TagInput ──────────────────────────────────────────────────────────────────
// Autocomplete + comma-separated creation.
// Ketik nama tag → pilih dari dropdown, atau ketik lalu tekan koma/Enter untuk buat baru.

function TagInput({
  slug,
  allTags,
  selectedTagIds,
  onChange,
}: {
  slug: string;
  allTags: Tag[];
  selectedTagIds: string[];
  onChange: (ids: string[]) => void;
}) {
  const [inputValue, setInputValue]   = useState("");
  const [open, setOpen]               = useState(false);
  const [localTags, setLocalTags]     = useState<Tag[]>(allTags);
  const [isCreating, startCreate]     = useTransition();
  const inputRef = useRef<HTMLInputElement>(null);

  const selectedTags = selectedTagIds
    .map((id) => localTags.find((t) => t.id === id))
    .filter((t): t is Tag => !!t);

  const searchTerm  = inputValue.trim();
  const available   = localTags.filter((t) => !selectedTagIds.includes(t.id));
  const filtered    = searchTerm
    ? available.filter((t) => t.name.toLowerCase().includes(searchTerm.toLowerCase()))
    : available;
  const exactMatch  = localTags.find((t) => t.name.toLowerCase() === searchTerm.toLowerCase());
  const canCreate   = searchTerm.length > 0 && !exactMatch;
  const showDropdown = open && (filtered.length > 0 || canCreate);

  function selectExisting(tag: Tag) {
    if (!selectedTagIds.includes(tag.id)) {
      onChange([...selectedTagIds, tag.id]);
    }
    setInputValue("");
    setTimeout(() => inputRef.current?.focus(), 0);
  }

  function removeTag(id: string) {
    onChange(selectedTagIds.filter((tid) => tid !== id));
  }

  function processInput(raw: string) {
    const name = raw.replace(/,+$/, "").trim();
    if (!name) { setInputValue(""); return; }

    // Cek apakah tag sudah ada (case-insensitive)
    const existing = localTags.find(
      (t) => t.name.toLowerCase() === name.toLowerCase()
    );
    if (existing) {
      selectExisting(existing);
      return;
    }

    // Buat tag baru via server action
    startCreate(async () => {
      const res = await createTagAction(slug, { name });
      if (!res.success) return; // error diam-diam; bisa tambah toast nanti
      const newTag: Tag = { id: res.data.tagId, name, slug: generateSlug(name) };
      setLocalTags((prev) => [...prev, newTag]);
      onChange([...selectedTagIds, newTag.id]);
      setInputValue("");
      setTimeout(() => inputRef.current?.focus(), 0);
    });
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === ",") {
      e.preventDefault();
      processInput(inputValue);
    } else if (e.key === "Enter" && inputValue.trim()) {
      e.preventDefault();
      processInput(inputValue);
    } else if (e.key === "Backspace" && !inputValue && selectedTagIds.length > 0) {
      // Hapus tag terakhir dengan backspace
      onChange(selectedTagIds.slice(0, -1));
    } else if (e.key === "Escape") {
      setOpen(false);
    }
  }

  return (
    <div className="space-y-2">
      {/* Pills tag yang sudah dipilih */}
      {selectedTags.length > 0 && (
        <div className="flex flex-wrap gap-1">
          {selectedTags.map((tag) => (
            <span
              key={tag.id}
              className="inline-flex items-center gap-0.5 rounded-full border border-primary/20 bg-primary/10 px-2 py-0.5 text-xs text-primary"
            >
              {tag.name}
              <button
                type="button"
                onClick={() => removeTag(tag.id)}
                className="ml-0.5 hover:opacity-70 transition-opacity"
              >
                <X className="h-2.5 w-2.5" />
              </button>
            </span>
          ))}
        </div>
      )}

      {/* Input dengan dropdown autocomplete */}
      <Popover open={showDropdown} onOpenChange={setOpen}>
        <PopoverAnchor asChild>
          <Input
            ref={inputRef}
            value={inputValue}
            onChange={(e) => {
              setInputValue(e.target.value);
              setOpen(true);
            }}
            onKeyDown={handleKeyDown}
            onFocus={() => setOpen(true)}
            onBlur={() => setTimeout(() => setOpen(false), 150)}
            placeholder={
              selectedTagIds.length === 0
                ? "Ketik tag, pisah koma..."
                : "Tambah tag..."
            }
            className="h-8 text-sm"
            disabled={isCreating}
          />
        </PopoverAnchor>

        <PopoverContent
          className="w-52 p-0"
          align="start"
          onOpenAutoFocus={(e) => e.preventDefault()}
          onInteractOutside={(e) => e.preventDefault()}
        >
          <Command>
            <CommandList>
              {/* Tag yang sudah ada */}
              {filtered.length > 0 && (
                <CommandGroup>
                  {filtered.slice(0, 8).map((tag) => (
                    <CommandItem
                      key={tag.id}
                      value={tag.name}
                      onSelect={() => selectExisting(tag)}
                    >
                      {tag.name}
                    </CommandItem>
                  ))}
                </CommandGroup>
              )}

              {/* Opsi buat tag baru */}
              {canCreate && (
                <>
                  {filtered.length > 0 && <CommandSeparator />}
                  <CommandGroup>
                    <CommandItem onSelect={() => processInput(inputValue)}>
                      <Plus className="h-3.5 w-3.5" />
                      Buat &ldquo;{searchTerm}&rdquo;
                    </CommandItem>
                  </CommandGroup>
                </>
              )}
            </CommandList>
          </Command>
        </PopoverContent>
      </Popover>

      <p className="text-xs text-muted-foreground">
        Pisah koma atau tekan Enter untuk tambah/buat tag baru
      </p>
    </div>
  );
}

// ── PostForm ──────────────────────────────────────────────────────────────────

export function PostForm({
  slug,
  postId,
  currentUserName,
  initialData,
  categories,
  tags,
  announcement,
}: PostFormProps) {
  const router = useRouter();
  const permModule = announcement ? "pengumuman" as const : "website" as const;
  const listPath = announcement ? `/app/${slug}/pengumuman` : `/app/${slug}/website/posts`;
  const [audience, setAudience] = useState<AnnouncementAudience>(announcement?.audience ?? "members");
  const [urgency, setUrgency]   = useState<AnnouncementUrgency>(announcement?.urgency ?? "normal");
  const [forOrgs, setForOrgs] = useState(!!announcement?.orgTarget);
  const [orgTarget, setOrgTarget] = useState<OrgTarget>(announcement?.orgTarget ?? { target: "all", tenantIds: [] });
  // Tanggal lokal peramban; berlaku sampai akhir hari itu
  const [expiresOn, setExpiresOn] = useState(() => {
    if (!announcement?.expiresOn) return "";
    const d = new Date(announcement.expiresOn);
    const pad = (n: number) => String(n).padStart(2, "0");
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  });
  const [isPending, startTransition] = useTransition();

  // Form state
  const [title, setTitle]           = useState(initialData.title);
  const [postSlug, setPostSlug]     = useState(initialData.postSlug);
  const [excerpt, setExcerpt]       = useState(initialData.excerpt);
  const [content, setContent]       = useState<string | null>(initialData.content);
  const [categoryId, setCategoryId] = useState<string>(initialData.categoryId ?? "");
  const [selectedTagIds, setSelectedTagIds] = useState<string[]>(initialData.tagIds);
  const [status, setStatus]         = useState<ContentStatus>(initialData.status);
  const [publishedAt, setPublishedAt] = useState<string>(() => {
    if (!initialData.publishedAt) return "";
    // initialData.publishedAt adalah UTC ISO string dari server.
    // Konversi ke format datetime-local pakai local time browser (bukan toISOString yang UTC).
    const d = new Date(initialData.publishedAt);
    const pad = (n: number) => String(n).padStart(2, "0");
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
  });
  const [isFeatured, setIsFeatured] = useState<boolean>(initialData.isFeatured);
  const [seoValues, setSeoValues]   = useState<SeoValues>(initialData.seo);

  // Byline — null berarti pakai default (lihat docs/arsitektur-penulis-post.md § 3)
  const [displayAuthorId, setDisplayAuthorId] = useState<string | null>(initialData.displayAuthorId ?? null);
  const [editorId, setEditorId]               = useState<string | null>(initialData.editorId ?? null);

  // Featured image
  const [coverId, setCoverId]       = useState<string | null>(initialData.coverId);
  const [coverUrl, setCoverUrl]     = useState<string | null>(initialData.coverUrl ?? null);
  const [pickerOpen, setPickerOpen] = useState(false);

  // Slug auto-generate
  const [slugEdited, setSlugEdited] = useState(false);

  function handleTitleChange(val: string) {
    setTitle(val);
    if (!slugEdited) setPostSlug(generateSlug(val));
  }

  function handleSlugChange(val: string) {
    setSlugEdited(true);
    setPostSlug(val);
  }

  function handleCoverSelect(media: MediaItem) {
    setCoverId(media.id);
    setCoverUrl(media.url);
    setPickerOpen(false);
  }

  function handleCoverRemove() {
    setCoverId(null);
    setCoverUrl(null);
  }

  function buildPayload(overrideStatus?: ContentStatus): PostFormData {
    return {
      title,
      slug:       postSlug,
      excerpt,
      content,
      coverId:    coverId ?? null,
      categoryId: categoryId || null,
      isFeatured,
      displayAuthorId,
      editorId,
      tagIds:     selectedTagIds,
      status:     overrideStatus ?? status,
      // Konversi datetime-local (local browser time) ke UTC ISO string sebelum kirim server.
      // new Date("2026-07-09T10:00") di browser WIB → UTC+7 → ISO "2026-07-09T03:00:00.000Z"
      publishedAt: publishedAt ? new Date(publishedAt).toISOString() : null,
      metaTitle:      seoValues.metaTitle,
      metaDesc:       seoValues.metaDesc,
      ogTitle:        seoValues.ogTitle,
      ogDescription:  seoValues.ogDescription,
      ogImageId:      seoValues.ogImageId,
      twitterCard:    seoValues.twitterCard as "summary" | "summary_large_image" | undefined,
      focusKeyword:   seoValues.focusKeyword,
      canonicalUrl:   seoValues.canonicalUrl,
      robots:         seoValues.robots as "index,follow" | "noindex" | "noindex,nofollow" | undefined,
      schemaType:     seoValues.schemaType as "Article" | "NewsArticle" | "BlogPosting" | undefined,
      structuredData: seoValues.structuredData,
    };
  }

  async function saveAnnouncement(target: ContentStatus) {
    const res = await saveAnnouncementAction(slug, postId, {
      title, slug: postSlug, excerpt, content, coverId, status: target, audience, urgency,
      orgTarget: forOrgs ? orgTarget : null,
      expiresAt: expiresOn ? new Date(`${expiresOn}T23:59:59`).toISOString() : null,
    });
    if (!res.success) { alert(res.error); return; }
    setStatus(target);
    if (postId === null) router.push(`${listPath}/${res.id}/edit`);
    else router.refresh();
  }

  function handleSave() {
    startTransition(async () => {
      if (announcement) return saveAnnouncement(status);
      if (postId === null) {
        // Create mode — record belum ada di DB
        const res = await createPostAction(slug, buildPayload());
        if (!res.success) { alert(res.error); return; }
        router.push(`/app/${slug}/website/posts/${res.data.postId}/edit`);
      } else {
        const res = await updatePostAction(slug, postId, buildPayload());
        if (!res.success) { alert(res.error); return; }
        router.refresh();
      }
    });
  }

  function handleChangeStatus(target: ContentStatus) {
    startTransition(async () => {
      if (announcement) return saveAnnouncement(target);
      if (postId === null) {
        const res = await createPostAction(slug, buildPayload(target));
        if (!res.success) { alert(res.error); return; }
        router.push(`/app/${slug}/website/posts/${res.data.postId}/edit`);
      } else {
        const res = await updatePostAction(slug, postId, buildPayload(target));
        if (!res.success) { alert(res.error); return; }
        setStatus(target);
        router.refresh();
      }
    });
  }

  // Label tombol simpan berdasarkan STATUS TERSIMPAN (bukan state dropdown saat ini)
  // agar tidak berubah saat user ganti dropdown sebelum klik simpan
  const savedStatus = initialData.status;
  const saveLabel =
    isPending                              ? "Menyimpan..."     :
    savedStatus === "published"            ? "Simpan Perubahan" :
    status     === "published"             ? "Terbitkan"        :
    status     === "archived"              ? "Arsipkan"         :
    "Simpan Draft";

  const saveIcon =
    status === "archived" ? <Archive className="h-4 w-4" /> : <Save className="h-4 w-4" />;

  const actionConfig: { label: string; target: ContentStatus; variant: "default" | "outline" } =
    status === "published"
      ? { label: "Jadikan Draft", target: "draft",     variant: "outline" }
      : { label: "Publikasikan",  target: "published", variant: "default" };

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="flex items-center gap-3 px-6 py-3 border-b border-border bg-background sticky top-0 z-10">
        <button
          onClick={() => router.push(listPath)}
          className="text-sm text-muted-foreground hover:text-foreground transition-colors"
        >
          ← {announcement ? "Pengumuman" : "Posts"}
        </button>
        <StatusBadge status={status} />
      </div>

      {/* Body — mobile: satu kolom natural scroll (sidebar di bawah main). Desktop: dua panel
          independen scroll seperti semula. Pola sama dengan event-form.tsx dkk, lihat
          docs/arsitektur-event.md § "Susulan — Layout Create/Edit juga responsive". */}
      <div className="flex flex-col md:flex-row flex-1 overflow-y-auto md:overflow-hidden">

        {/* ── Konten utama ──────────────────────────────────────────── */}
        <div className="flex-1 md:overflow-y-auto p-4 md:p-6 space-y-4">

          <Input
            value={title}
            onChange={(e) => handleTitleChange(e.target.value)}
            placeholder={announcement ? "Judul pengumuman..." : "Judul post..."}
            className="text-2xl font-bold border-0 border-b rounded-none px-0 focus-visible:ring-0 h-auto py-2"
          />

          {forOrgs ? null : announcement && audience === "members" ? (
            <p className="flex items-center gap-2 text-sm text-muted-foreground">
              <Globe className="h-3.5 w-3.5 shrink-0" /> Alamat dibuat acak supaya judul khusus anggota tidak terbaca dari tautan.
            </p>
          ) : (
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Globe className="h-3.5 w-3.5 shrink-0" />
            <span className="shrink-0">/{slug}/{announcement ? "pengumuman/" : ""}</span>
            <Input
              value={postSlug}
              onChange={(e) => handleSlugChange(e.target.value)}
              className="h-7 text-sm font-mono border-0 border-b rounded-none px-0 focus-visible:ring-0"
              placeholder="slug-url"
            />
          </div>
          )}

          <Textarea
            value={excerpt}
            onChange={(e) => setExcerpt(e.target.value)}
            placeholder="Ringkasan singkat (opsional)..."
            className="resize-none text-sm min-h-[60px]"
            rows={2}
          />

          <TiptapEditor
            slug={slug}
            content={content}
            onChange={(json) => setContent(json)}
            placeholder={announcement ? "Tulis isi pengumuman..." : "Mulai menulis artikel..."}
          />

          {!announcement && (
            <SeoPanel
              slug={slug}
              values={seoValues}
              onChange={setSeoValues}
              contentType="post"
              title={title}
            />
          )}
        </div>

        {/* ── Sidebar kanan ──────────────────────────────────────────── */}
        <div className="w-full md:w-72 md:shrink-0 border-t md:border-t-0 md:border-l border-border md:overflow-y-auto flex flex-col">
          <div className="flex-1 p-4 space-y-5">

            {/* Status */}
            <div className="space-y-2">
              <SidebarLabel>Status</SidebarLabel>
              <Select
                value={status}
                onValueChange={(val) => {
                  const next = val as ContentStatus;
                  setStatus(next);
                  if (next === "published" && !publishedAt) {
                    const now = new Date();
                    const pad = (n: number) => String(n).padStart(2, "0");
                    // Gunakan local time browser — bukan toISOString() yang selalu UTC
                    setPublishedAt(
                      `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}T${pad(now.getHours())}:${pad(now.getMinutes())}`
                    );
                  }
                }}
              >
                <SelectTrigger className="w-full text-sm">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="draft">Draft</SelectItem>
                  <SelectItem value="published">Terbit</SelectItem>
                  <SelectItem value="archived">Arsip</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {announcement && (
              <>
                <div className="space-y-2">
                  <SidebarLabel>Sasaran</SidebarLabel>
                  <Select value={forOrgs ? "org" : audience} onValueChange={(v) => {
                    setForOrgs(v === "org");
                    if (v !== "org") setAudience(v as AnnouncementAudience);
                  }}>
                    <SelectTrigger className="w-full text-sm"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {announcement.orgs && <SelectItem value="org">Organisasi (pengurus)</SelectItem>}
                      <SelectItem value="members">Khusus anggota</SelectItem>
                      <SelectItem value="public">Publik</SelectItem>
                    </SelectContent>
                  </Select>
                  <p className="text-xs text-muted-foreground">
                    {forOrgs ? "Dashboard pengurus organisasi yang dipilih. Tidak tampil di website."
                      : audience === "members" ? "Hanya anggota yang sudah masuk." : "Siapa saja yang membuka website."}
                  </p>
                  {forOrgs && announcement.orgs && (
                    <OrgTargetPicker value={orgTarget} onChange={setOrgTarget} types={["cabang", "forum", "marhalah"]} orgs={announcement.orgs} />
                  )}
                </div>
                <div className="space-y-2">
                  <SidebarLabel>Urgensi</SidebarLabel>
                  <Select value={urgency} onValueChange={(v) => setUrgency(v as AnnouncementUrgency)}>
                    <SelectTrigger className="w-full text-sm"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="normal">Biasa</SelectItem>
                      {(announcement.canUrgent || urgency === "urgent") && <SelectItem value="urgent">Urgent</SelectItem>}
                    </SelectContent>
                  </Select>
                  <p className="text-xs text-muted-foreground">
                    {urgency === "urgent" ? "Muncul sebagai popup, selain di lonceng." : "Masuk lonceng dan menu Pengumuman."}
                  </p>
                </div>
                <div className="space-y-2">
                  <SidebarLabel>Berlaku Sampai</SidebarLabel>
                  <input
                    type="date"
                    value={expiresOn}
                    onChange={(e) => setExpiresOn(e.target.value)}
                    className="w-full rounded-md border border-input bg-background px-3 py-1.5 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  />
                  <p className="text-xs text-muted-foreground">Kosongkan bila tidak ada batas.</p>
                </div>
              </>
            )}

            {/* Tanggal Terbit — hanya tampil saat status published */}
            {!announcement && status === "published" && (
              <div className="space-y-2">
                <SidebarLabel>Tanggal Terbit</SidebarLabel>
                <input
                  type="datetime-local"
                  value={publishedAt}
                  onChange={(e) => setPublishedAt(e.target.value)}
                  className="w-full rounded-md border border-input bg-background px-3 py-1.5 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                />
                <p className="text-xs text-muted-foreground">
                  Bisa diisi mundur untuk berita lama.
                </p>
              </div>
            )}

            {!announcement && (<>
            <Separator />

            {/* Penulis & Editor — byline publik, terpisah dari authorId internal.
                Lihat docs/arsitektur-penulis-post.md */}
            <div className="space-y-2">
              <SidebarLabel>Penulis</SidebarLabel>
              <AuthorPicker
                slug={slug}
                label="Penulis"
                value={displayAuthorId}
                onChange={setDisplayAuthorId}
                emptyHint={`Default: ${currentUserName ?? "yang login"}`}
              />
            </div>

            <div className="space-y-2">
              <SidebarLabel>Editor</SidebarLabel>
              <AuthorPicker
                slug={slug}
                label="Editor"
                value={editorId}
                onChange={setEditorId}
                emptyHint="(Opsional — kosongkan kalau tidak ada penyunting)"
              />
            </div>

            <Separator />

            {/* Berita Unggulan */}
            <div className="flex items-center justify-between gap-3">
              <div>
                <SidebarLabel>Berita Unggulan</SidebarLabel>
                <p className="text-xs text-muted-foreground mt-0.5">Tampil di section unggulan</p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={isFeatured}
                onClick={() => setIsFeatured((v) => !v)}
                className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 ${isFeatured ? "bg-primary" : "bg-input"}`}
              >
                <span
                  className={`pointer-events-none block h-5 w-5 rounded-full bg-white shadow-lg ring-0 transition-transform ${isFeatured ? "translate-x-5" : "translate-x-0"}`}
                />
              </button>
            </div>

            </>)}

            <Separator />

            {/* Featured Image */}
            <div className="space-y-2">
              <SidebarLabel>Featured Image</SidebarLabel>
              {coverId && coverUrl ? (
                <div className="space-y-2">
                  <div className="relative w-full aspect-video rounded-md overflow-hidden border border-border bg-muted">
                    <Image
                      src={coverUrl}
                      alt="Featured image"
                      fill
                      className="object-cover"
                      sizes="288px"
                    />
                  </div>
                  <div className="flex gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      className="flex-1 gap-1.5 text-xs"
                      onClick={() => setPickerOpen(true)}
                    >
                      <RefreshCw className="h-3 w-3" />
                      Ganti
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      className="gap-1.5 text-xs text-destructive hover:text-destructive"
                      onClick={handleCoverRemove}
                    >
                      <X className="h-3 w-3" />
                      Hapus
                    </Button>
                  </div>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setPickerOpen(true)}
                  className={[
                    "w-full aspect-video rounded-md border-2 border-dashed border-border",
                    "flex flex-col items-center justify-center gap-2",
                    "text-muted-foreground hover:text-foreground hover:border-foreground/30",
                    "transition-colors cursor-pointer",
                  ].join(" ")}
                >
                  <ImagePlus className="h-6 w-6" />
                  <span className="text-xs">Pilih Gambar Featured</span>
                </button>
              )}
            </div>

            {!announcement && (<>
            <Separator />

            {/* Kategori */}
            <div className="space-y-2">
              <SidebarLabel>Kategori</SidebarLabel>
              <CategoryCombobox
                slug={slug}
                allCategories={categories}
                value={categoryId}
                onChange={setCategoryId}
              />
            </div>

            <Separator />

            {/* Tags */}
            <div className="space-y-2">
              <SidebarLabel>Tag</SidebarLabel>
              <TagInput
                slug={slug}
                allTags={tags}
                selectedTagIds={selectedTagIds}
                onChange={setSelectedTagIds}
              />
            </div>
            </>)}

          </div>

          {/* Tombol aksi — sticky bottom */}
          <div className="p-4 border-t border-border space-y-2 bg-background">
            <CanSave module={permModule}><Button
              className="w-full gap-1.5"
              onClick={handleSave}
              disabled={isPending}
              variant="outline"
            >
              {saveIcon}
              {saveLabel}
            </Button></CanSave>
            <CanSave module={permModule}><Button
              className="w-full gap-1.5"
              onClick={() => handleChangeStatus(actionConfig.target)}
              disabled={isPending}
              variant={actionConfig.variant}
            >
              {actionConfig.target === "published"
                ? <><Globe className="h-4 w-4" /> {actionConfig.label}</>
                : <><EyeOff className="h-4 w-4" /> {actionConfig.label}</>
              }
            </Button></CanSave>
          </div>
        </div>
      </div>

      {/* MediaPicker */}
      <MediaPicker
        slug={slug}
        open={pickerOpen}
        onClose={() => setPickerOpen(false)}
        onSelect={handleCoverSelect}
        module="website"
        accept={["image/"]}
      />
    </div>
  );
}
