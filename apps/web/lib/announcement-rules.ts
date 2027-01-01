// Siapa boleh apa pada pengumuman (docs/rencana-pengumuman.md § 4). Dipakai server action DAN tampilan admin.
import { ORG_SOURCE } from "@/lib/org-audience";
import { canDelete, canEdit, canManageMembership, canWrite, isOwnOnly, type TenantUserForPermission } from "@/lib/permissions";

type User = TenantUserForPermission & { id: string };
type Row = { authorId: string | null; urgency: string; source: string | null };

/** Urgent = popup di layar semua orang: hanya owner, ketua, sekretaris. */
export const canPublishUrgent = (user: User) => canManageMembership(user);

/** Pengumuman untuk organisasi lain: hanya IKPM Pusat (dicek pemanggil) oleh owner, ketua, sekretaris. */
export const canAddressOrgs = (user: User) => canManageMembership(user);

// Otomatis/kiriman platform terkunci; kiriman organisasi hanya oleh yang boleh membuatnya
const locked = (user: User, row: Row) => (row.source?.startsWith(ORG_SOURCE) ? !canAddressOrgs(user) : !!row.source)
  || (row.urgency === "urgent" && !canPublishUrgent(user));

export function canModifyAnnouncement(user: User, row: Row): boolean {
  if (locked(user, row) || !canWrite(user, "pengumuman")) return false;
  return canEdit(user, "pengumuman") || row.authorId === user.id;
}

export function canRemoveAnnouncement(user: User, row: Row): boolean {
  if (locked(user, row)) return false;
  return canDelete(user, "pengumuman") || (isOwnOnly(user, "pengumuman") && row.authorId === user.id);
}
