"use client"

import { EditLockGate } from "@/components/members/edit-lock"
import { MemberWizard } from "./member-wizard"
import { Step1Identity } from "./step1-identity"
import { Step2Contact } from "./step2-contact"
import type { RefProfession } from "@jalajogja/db"

interface MemberWizardShellProps {
  slug: string
  tenantId: string
  tenantName: string
  professions: RefProfession[]
  cabangList: { id: string; nama: string }[]
}

export function MemberWizardShell({
  slug,
  tenantId,
  tenantName,
  professions,
  cabangList,
}: MemberWizardShellProps) {
  return (
    <MemberWizard slug={slug}>
      {({ currentStep, memberId, onStep1Success, onStepSuccess }) => (
        <>
          {currentStep === 1 && (
            <Step1Identity
              slug={slug}
              professions={professions}
              cabangList={cabangList}
              onSuccess={onStep1Success}
            />
          )}
          {currentStep === 2 && memberId && (
            <EditLockGate slug={slug} memberId={memberId} baseVersion={0}>
            <Step2Contact
              memberId={memberId}
              slug={slug}
              tenantId={tenantId}
              tenantName={tenantName}
              onSuccess={onStepSuccess}
            />
            </EditLockGate>
          )}
        </>
      )}
    </MemberWizard>
  )
}
