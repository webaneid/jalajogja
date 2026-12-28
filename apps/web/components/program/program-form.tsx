"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ImagePlus, Plus, X } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { TiptapEditor } from "@/components/editor/tiptap-editor";
import { MediaPicker, type MediaItem } from "@/components/media/media-picker";
import { SeoPanel, type SeoValues } from "@/components/seo/seo-panel";
import { generateSlug } from "@/lib/seo";
import { deleteProgramAction, saveProgramAction } from "@/app/(dashboard)/app/[tenant]/members/sinergi/program/actions";

type Status = "draft" | "published" | "archived";
type Props = {
  slug: string;
  programId: string | null;
  canDeleteProgram: boolean;
  initial: {
    title: string; slug: string; excerpt: string; content: string | null; coverId: string | null; coverUrl: string | null;
    status: Status; categories: { id?: string; name: string }[]; seo?: Partial<SeoValues>;
  };
};

export function ProgramForm({ slug, programId, canDeleteProgram, initial }: Props) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [title, setTitle] = useState(initial.title);
  const [address, setAddress] = useState(initial.slug);
  const [addressEdited, setAddressEdited] = useState(!!programId);
  const [excerpt, setExcerpt] = useState(initial.excerpt);
  const [content, setContent] = useState<string | null>(initial.content);
  const [status, setStatus] = useState<Status>(initial.status);
  const [cover, setCover] = useState({ id: initial.coverId, url: initial.coverUrl });
  const [categories, setCategories] = useState<{ key: string; id?: string; name: string }[]>(
    (initial.categories.length ? initial.categories : [{ name: "" }]).map((c) => ({ ...c, key: c.id ?? crypto.randomUUID() })),
  );
  const [picker, setPicker] = useState(false);
  const [seo, setSeo] = useState<SeoValues>({
    metaTitle: "", metaDesc: "", focusKeyword: "", ogTitle: "", ogDescription: "", ogImageId: null, ogImageUrl: null,
    twitterCard: "summary_large_image", canonicalUrl: "", robots: "index,follow", schemaType: "WebPage", structuredData: "",
    ...initial.seo,
  });
  const [askDelete, setAskDelete] = useState(false);
  const [message, setMessage] = useState("");

  const save = () => start(async () => {
    setMessage("");
    const res = await saveProgramAction(slug, programId, {
      title, slug: address, excerpt, content, coverId: cover.id, status,
      seo: {
        metaTitle: seo.metaTitle, metaDesc: seo.metaDesc, focusKeyword: seo.focusKeyword, ogTitle: seo.ogTitle,
        ogDescription: seo.ogDescription, ogImageId: seo.ogImageId, twitterCard: seo.twitterCard,
        canonicalUrl: seo.canonicalUrl, robots: seo.robots,
      },
      categories: categories.map(({ id, name }) => ({ id, name })),
    });
    if (!res.ok) { setMessage(res.error); return; }
    if (!programId) router.push(`/app/${slug}/members/sinergi/program/${res.id}`);
    else { setMessage("Tersimpan."); router.refresh(); }
  });

  return (
    <div className="space-y-4">
      <label className="block space-y-1 text-sm">
        <span className="font-medium">Nama program *</span>
        <Input value={title} maxLength={150} placeholder="Sinergi FORBIS dan Pesantren"
          onChange={(e) => { setTitle(e.target.value); if (!addressEdited) setAddress(generateSlug(e.target.value)); }} />
      </label>
      <label className="block space-y-1 text-sm">
        <span className="font-medium">Alamat halaman *</span>
        <Input value={address} maxLength={80} className="font-mono" onChange={(e) => { setAddressEdited(true); setAddress(e.target.value); }} />
        <span className="block text-xs text-muted-foreground">Menjadi /{address || "alamat-program"}</span>
      </label>
      <label className="block space-y-1 text-sm">
        <span className="font-medium">Ringkasan</span>
        <Textarea value={excerpt} maxLength={300} rows={2} onChange={(e) => setExcerpt(e.target.value)} />
      </label>
      <div className="space-y-1 text-sm">
        <span className="font-medium">Deskripsi program</span>
        <TiptapEditor slug={slug} content={content} onChange={setContent} placeholder="Jelaskan program ini..." />
      </div>

      <div className="space-y-2 text-sm">
        <span className="font-medium">Gambar program</span>
        {cover.url && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={cover.url} alt="" className="aspect-video w-full max-w-sm rounded-md border border-border object-cover" />
        )}
        <div className="flex gap-2">
          <Button type="button" variant="outline" size="sm" onClick={() => setPicker(true)}><ImagePlus className="h-4 w-4 mr-1" />{cover.url ? "Ganti" : "Pilih gambar"}</Button>
          {cover.url && <Button type="button" variant="outline" size="sm" onClick={() => setCover({ id: null, url: null })}>Hapus gambar</Button>}
        </div>
      </div>

      <div className="space-y-2 text-sm">
        <span className="font-medium">Kategori kebutuhan</span>
        <p className="text-xs text-muted-foreground">Misal: Perlengkapan Asrama, Pelatihan, Website, Magang/PKL. Menghapus kategori ikut menghapus kebutuhan masuk di kategori itu.</p>
        {categories.map((c) => (
          <div key={c.key} className="flex gap-2">
            <Input value={c.name} maxLength={60} placeholder="Nama kategori"
              onChange={(e) => setCategories((list) => list.map((x) => (x.key === c.key ? { ...x, name: e.target.value } : x)))} />
            <Button type="button" variant="outline" size="icon" aria-label="Hapus kategori"
              onClick={() => setCategories((list) => list.filter((x) => x.key !== c.key))}><X className="h-4 w-4" /></Button>
          </div>
        ))}
        <Button type="button" variant="outline" size="sm" onClick={() => setCategories((l) => [...l, { key: crypto.randomUUID(), name: "" }])}>
          <Plus className="h-4 w-4 mr-1" />Tambah kategori
        </Button>
      </div>

      <SeoPanel slug={slug} contentType="page" title={title} content={content ?? ""} values={seo} onChange={setSeo} noSchema />

      <div className="space-y-1 text-sm">
        <span className="font-medium">Status</span>
        <Select value={status} onValueChange={(v) => setStatus(v as Status)}>
          <SelectTrigger className="w-full max-w-xs"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="draft">Draft</SelectItem>
            <SelectItem value="published">Terbit</SelectItem>
            <SelectItem value="archived">Arsip</SelectItem>
          </SelectContent>
        </Select>
        <p className="text-xs text-muted-foreground">Saat diterbitkan, anggota mendapat pemberitahuan di lonceng.</p>
      </div>

      {message && <p className="text-sm text-muted-foreground" role="status">{message}</p>}
      <div className="flex flex-wrap items-center gap-3">
        <Button type="button" onClick={save} disabled={pending}>{pending ? "Menyimpan..." : "Simpan"}</Button>
        {programId && canDeleteProgram && (askDelete ? (
          <span className="flex items-center gap-2 text-sm">
            Hapus program beserta peserta dan kebutuhan masuknya?
            <button type="button" disabled={pending} className="font-semibold text-destructive hover:underline"
              onClick={() => start(async () => {
                const res = await deleteProgramAction(slug, programId);
                if (!res.ok) { setMessage(res.error); return; }
                router.push(`/app/${slug}/members/sinergi/program`);
              })}>Ya, hapus</button>
            <button type="button" className="hover:underline" onClick={() => setAskDelete(false)}>Batal</button>
          </span>
        ) : (
          <button type="button" className="text-sm text-destructive hover:underline" onClick={() => setAskDelete(true)}>Hapus program</button>
        ))}
      </div>

      <MediaPicker slug={slug} open={picker} onClose={() => setPicker(false)} module="website" accept={["image/"]}
        onSelect={(m: MediaItem) => { setCover({ id: m.id, url: m.url }); setPicker(false); }} />
    </div>
  );
}
