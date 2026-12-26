"use client"

// Isian gambar saat ADMIN mengisi data anggota: media tenant (admin tidak boleh masuk pustaka pribadi anggota).
import * as React from "react"
import { ImageIcon } from "lucide-react"
import { Button } from "@/components/ui/button"
import { MediaPicker, type MediaItem } from "@/components/media/media-picker"
import { cn } from "@/lib/utils"

export function PhotoPickerField({
  slug,
  label,
  value,
  onChange,
  shape = "square",
  disabled = false,
}: {
  slug: string
  label: string
  value: string
  onChange: (url: string) => void
  shape?: "square" | "wide"
  disabled?: boolean
}) {
  const [pickerOpen, setPickerOpen] = React.useState(false)
  const boxCls = shape === "square" ? "h-16 w-16" : "h-16 w-28"

  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-sm font-medium text-foreground">
        {label} <span className="font-normal text-muted-foreground">(opsional)</span>
      </span>
      <div className="flex items-center gap-3">
        {value ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={value}
            alt={label}
            className={cn("shrink-0 rounded-md border border-border object-cover", boxCls)}
          />
        ) : (
          <div className={cn(
            "flex shrink-0 items-center justify-center rounded-md border border-dashed border-muted-foreground/40 text-muted-foreground",
            boxCls
          )}>
            <ImageIcon className="size-5" />
          </div>
        )}
        <div className="flex flex-col gap-1.5">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={disabled}
            onClick={() => setPickerOpen(true)}
          >
            {value ? "Ganti Foto" : "Pilih Foto"}
          </Button>
          {value && (
            <button
              type="button"
              onClick={() => onChange("")}
              disabled={disabled}
              className="text-left text-xs text-muted-foreground transition-colors hover:text-destructive disabled:pointer-events-none disabled:opacity-50"
            >
              Hapus
            </button>
          )}
        </div>
      </div>
      <MediaPicker
        slug={slug}
        open={pickerOpen}
        onClose={() => setPickerOpen(false)}
        onSelect={(media: MediaItem) => { onChange(media.url); setPickerOpen(false) }}
        module="akun"
        accept={["image/"]}
      />
    </div>
  )
}
