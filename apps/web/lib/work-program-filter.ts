// Saringan yang sama dipakai halaman (client) dan PDF (server).
export type ProgramFilter = { division: string; pokok: string; year: string; month: string; state: string; status: string };

export function matchProgram(r: {
  divisionName: string; program: number; startMonth: string; endMonth: string; state?: string | null; status: string;
}, f: Partial<ProgramFilter>) {
  const year = f.year ?? "", month = f.month ?? "";
  if (f.division && r.divisionName !== f.division) return false;
  if (f.pokok && String(r.program) !== f.pokok) return false;
  if (f.state && r.state !== f.state) return false;
  if (f.status && r.status !== f.status) return false;
  // Tahun/bulan: program yang rentang jadwalnya menyentuhnya
  if (year && (r.startMonth.slice(0, 4) > year || r.endMonth.slice(0, 4) < year)) return false;
  if (month && (r.startMonth > month || r.endMonth < month)) return false;
  return true;
}
