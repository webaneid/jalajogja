// Pilihan sasaran notifikasi, dipakai formulir dan server
export const ORG_TYPES = { cabang: "Cabang", forum: "Forum", marhalah: "Marhalah", pusat: "IKPM Pusat" } as const;
export type OrgType = keyof typeof ORG_TYPES;
export type NoticeInput = {
  title: string; body: string; target: "all" | "tenants" | OrgType; tenantIds: string[];
  important: boolean; expiresOn: string;
};
