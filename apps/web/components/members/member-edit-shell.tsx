"use client"

import * as React from "react"
import { cn } from "@/lib/utils"
import { LengkapiForm, type MemberData, type EducationRow } from "@/app/(public)/[tenant]/akun/lengkapi/lengkapi-form"
import { UsahaClient, type ApiRow as BusinessRow } from "@/app/(public)/[tenant]/akun/usaha/usaha-client"
import { PesantrenClient, type ApiRow as PesantrenRow } from "@/app/(public)/[tenant]/akun/pesantren/pesantren-client"
import { ProfesionalClient, type ProfessionalRow } from "@/app/(public)/[tenant]/akun/profesional/profesional-client"
import type { RefProfession } from "@jalajogja/db"
import type { EkosistemModulesConfig, EkosistemModuleLabels } from "@/lib/ekosistem-modules"
import { resolveEkosistemModuleLabel } from "@/lib/ekosistem-modules"
import type { TaxonomyOverrides } from "@/lib/taxonomy-overrides"
import { CanSave } from "@/components/dashboard/permission-context";

// ─── Types ────────────────────────────────────────────────────────────────────

interface MemberEditShellProps {
  memberId: string
  slug: string
  data: MemberData
  educations: EducationRow[]
  status: string
  joinedAt: string | null
  businessRows: BusinessRow[]
  pesantrenRows: PesantrenRow[]
  professionalRows: ProfessionalRow[]
  initialTab?: string
  // Modul ekosistem aktif tenant ini — tab "Data Usaha" hilang kalau modul Usaha dimatikan
  // admin (lib/ekosistem-modules.ts). Opsional: kalau tidak dikirim, semua tab tampil
  // (perilaku lama).
  enabledModules?: EkosistemModulesConfig
  // Label Kategori/Sektor/Bidang Usaha custom tenant (docs/arsitektur-ekosistem.md § 10).
  // Opsional: caller lama yang belum di-update tetap dapat label kanonik bawaan.
  taxonomyOverrides?: TaxonomyOverrides
  // Label custom nama modul "Usaha" (2026-08-07, /members/pengaturan/direktori) — dipakai untuk tab
  // "Data Usaha". Opsional: caller lama tetap dapat label kanonik bawaan.
  moduleLabels?: EkosistemModuleLabels
}

type TabId = "identitas" | "kontak" | "pendidikan" | "usaha" | "pesantren" | "profesional"

const TABS: { id: TabId; label: string }[] = [
  { id: "identitas",   label: "Identitas" },
  { id: "kontak",      label: "Kontak & Alamat" },
  { id: "pendidikan",  label: "Pendidikan" },
  { id: "usaha",       label: "Data Usaha" },
  { id: "pesantren",   label: "Data Pesantren" },
  { id: "profesional", label: "Data Profesional" },
]

// Tiap tab = form yang sama dengan /akun, dengan tombol simpan sendiri
const STEP: Partial<Record<TabId, 1 | 2 | 3>> = { identitas: 1, kontak: 2, pendidikan: 3 }

// ─── MemberEditShell ──────────────────────────────────────────────────────────

export function MemberEditShell({
  memberId,
  slug,
  data,
  educations,
  status,
  joinedAt,
  businessRows,
  pesantrenRows,
  professionalRows,
  initialTab,
  enabledModules,
  taxonomyOverrides,
  moduleLabels,
}: MemberEditShellProps) {
  const [activeTab, setActiveTab] = React.useState<TabId>(
    () => TABS.find((t) => t.id === initialTab && (!enabledModules || !(t.id in enabledModules) || enabledModules[t.id as keyof EkosistemModulesConfig]))?.id ?? "identitas"
  )

  const usahaLabel = resolveEkosistemModuleLabel("usaha", moduleLabels ?? {})
  const pesantrenLabel = resolveEkosistemModuleLabel("pesantren", moduleLabels ?? {})
  const profesionalLabel = resolveEkosistemModuleLabel("profesional", moduleLabels ?? {})
  const labels: Partial<Record<TabId, string>> = {
    usaha: `Data ${usahaLabel}`, pesantren: `Data ${pesantrenLabel}`, profesional: `Data ${profesionalLabel}`,
  }
  const tabs = TABS
    .filter((tab) => (tab.id !== "usaha" && tab.id !== "pesantren" && tab.id !== "profesional") || !enabledModules || enabledModules[tab.id])
    .map((tab) => ({ ...tab, label: labels[tab.id] ?? tab.label }))

  return (
    <div className="space-y-6">
      {/* ── Tab Nav ── */}
      <div className="flex flex-wrap border-b">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id)}
            className={cn(
              "relative px-4 py-2.5 text-sm font-medium transition-colors",
              activeTab === tab.id
                ? "border-b-2 border-primary text-primary"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* ── Tab Content ── */}
      <div>
        {STEP[activeTab] && (
          <LengkapiForm
            key={activeTab}
            admin={{ memberId, data, educations, status, joinedAt, only: STEP[activeTab] }}
          />
        )}
        {activeTab === "usaha" && (
          <UsahaClient
            slug={slug}
            baseUrl=""
            moduleLabel={usahaLabel}
            taxonomyOverrides={taxonomyOverrides ?? {}}
            admin={{ memberId, initialRows: businessRows }}
          />
        )}
        {activeTab === "pesantren" && (
          <PesantrenClient
            slug={slug}
            baseUrl=""
            moduleLabel={pesantrenLabel}
            admin={{ memberId, initialRows: pesantrenRows }}
          />
        )}
        {activeTab === "profesional" && (
          <ProfesionalClient
            slug={slug}
            baseUrl=""
            moduleLabel={profesionalLabel}
            admin={{ memberId, initialRows: professionalRows }}
          />
        )}
      </div>
    </div>
  )
}
