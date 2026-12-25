// Siapa boleh apa pada pengumuman (docs/rencana-pengumuman.md § 4). Dipakai server action DAN tampilan admin.
import { canDelete, canEdit, canManageMembership, canWrite, isOwnOnly, type TenantUserForPermission } from "@/lib/permissions";

type User = TenantUserForPermission & { id: string };
type Row = { authorId: string | null; urgency: string; source: string | null };

/** Urgent = popup di layar semua orang: hanya owner, ketua, sekretaris. */
export const canPublishUrgent = (user: User) => canManageMembership(user);

const locked = (user: User, row: Row) => !!row.source || (row.urgency === "urgent" && !canPublishUrgent(user));

export function canModifyAnnouncement(user: User, row: Row): boolean {
  if (locked(user, row) || !canWrite(user, "pengumuman")) return false;
  return canEdit(user, "pengumuman") || row.authorId === user.id;
}

export function canRemoveAnnouncement(user: User, row: Row): boolean {
  if (locked(user, row)) return false;
  return canDelete(user, "pengumuman") || (isOwnOnly(user, "pengumuman") && row.authorId === user.id);
}
