export const dynamic = "force-dynamic";
// Cetak matriks / bahan evaluasi. Isi disaring ADR-0013: divisi hanya mencetak miliknya.
import { NextRequest, NextResponse } from "next/server";
import { getSettings } from "@jalajogja/db";
import { PdfBusyError, renderLetterPdf } from "@/lib/letter-pdf.server";
import { pageSettings } from "@/lib/page-settings";
import { checkRateLimit } from "@/lib/rate-limit";
import { evaluationRows } from "@/lib/work-evaluation.server";
import { buildWorkProgramHtml } from "@/lib/work-program-html";
import { visibleTerms } from "@/lib/work-program-data.server";
import { matchProgram, type ProgramFilter } from "@/lib/work-program-filter";
import { fail, routeGate } from "@/lib/work-program-route.server";

export async function GET(req: NextRequest) {
  const g = await routeGate(req);
  if (!g) return fail("Akses ditolak.", 403);
  if (!checkRateLimit(`proker-pdf:${g.access.tenantUser.id}`, 30, 10 * 60_000).allowed) return fail("Terlalu sering. Coba lagi nanti.", 429);
  const q = req.nextUrl.searchParams;
  const term = (await visibleTerms(g.tc, g.scope)).find((t) => t.id === q.get("periode"));
  if (!term) return fail("Periode tidak ditemukan.", 404);

  const kind = q.get("jenis") === "evaluasi" ? "evaluasi" : "matriks";
  const filter: ProgramFilter = {
    division: q.get("divisi") ?? "", pokok: q.get("pokok") ?? "", year: q.get("tahun") ?? "",
    month: q.get("bulan") ?? "", state: q.get("keadaan") ?? "", status: q.get("status") ?? "",
  };
  const all = await evaluationRows(g.tc, g.scope, term.id);
  // Bahan evaluasi hanya berisi program yang sudah disahkan
  const rows = all.filter((r) => matchProgram(r, filter) && (kind === "matriks" || r.status === "approved"));
  const [general, display] = await Promise.all([getSettings(g.tc, "general"), getSettings(g.tc, "display")]);
  const page = pageSettings(general, display);

  try {
    const pdf = await renderLetterPdf(buildWorkProgramHtml({
      kind, rows, termName: term.name, fonts: page.fonts,
      orgName: (general["site_name"] as string | undefined) || g.access.tenant.name,
      filterText: [filter.division, filter.year, filter.month].filter(Boolean).join(" · ").slice(0, 150),
    }), page.paper, { landscape: true });
    return new NextResponse(new Uint8Array(pdf), {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `inline; filename="${kind === "evaluasi" ? "evaluasi-" : ""}program-kerja.pdf"`,
        "Cache-Control": "private, no-store",
      },
    });
  } catch (err) {
    if (err instanceof PdfBusyError) return fail("Sedang sibuk, coba lagi sebentar.", 503);
    console.error("[work-program pdf]", err);
    return fail("Gagal membuat PDF.", 500);
  }
}
