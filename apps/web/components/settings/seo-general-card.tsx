"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { MediaPicker, type MediaItem } from "@/components/media/media-picker";
import { saveSeoGeneralAction } from "@/app/(dashboard)/app/[tenant]/settings/actions";

export function SeoGeneralCard({ slug, shareImage, blockAiTraining }: { slug: string; shareImage: string | null; blockAiTraining: boolean }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [open, setOpen] = useState(false);
  const [preview, setPreview] = useState(shareImage);
  const [imageId, setImageId] = useState<string | null | undefined>(undefined);   // undefined = tidak diubah
  const [block, setBlock] = useState(blockAiTraining);

  function save() {
    start(async () => {
      const res = await saveSeoGeneralAction(slug, { shareImageId: imageId, blockAiTraining: block });
      if (res.error) { toast.error(res.error); return; }
      setImageId(undefined);
      toast.success("Tersimpan");
      router.refresh();
    });
  }

  return (
    <div className="space-y-5 rounded-xl border border-border p-4">
      <div className="space-y-2">
        <Label>Gambar share bawaan</Label>
        <p className="text-xs text-muted-foreground">Dipakai saat halaman tanpa gambar dibagikan. Ukuran ideal 1200 × 630. Kosong = logo.</p>
        {preview && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={preview} alt="" className="aspect-video w-full max-w-sm rounded-lg border border-border object-cover" />
        )}
        <div className="flex gap-2">
          <Button type="button" variant="outline" size="sm" onClick={() => setOpen(true)}>Pilih gambar</Button>
          {preview && <Button type="button" variant="ghost" size="sm" onClick={() => { setPreview(null); setImageId(null); }}>Hapus</Button>}
        </div>
      </div>

      <label className="flex items-start gap-3 text-sm">
        <input type="checkbox" className="mt-0.5 h-4 w-4" checked={block} onChange={(e) => setBlock(e.target.checked)} />
        <span>
          <span className="font-medium">Tolak perayap pelatihan AI</span>
          <span className="block text-xs text-muted-foreground">
            Menambahkan larangan di robots.txt untuk bot seperti GPTBot dan ClaudeBot. Tidak memengaruhi pencarian Google.
          </span>
        </span>
      </label>

      <Button onClick={save} disabled={pending}>{pending ? "Menyimpan..." : "Simpan"}</Button>

      <MediaPicker slug={slug} open={open} onClose={() => setOpen(false)} module="website" accept={["image/"]}
        onSelect={(item: MediaItem) => { setPreview(item.url); setImageId(item.id); setOpen(false); }} />
    </div>
  );
}
