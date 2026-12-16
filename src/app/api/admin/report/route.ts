import { route } from "@/lib/errors";
import { requireAdmin } from "@/lib/server/admin";
import { buildReportPdf } from "@/lib/server/report";
import { loadPartyData } from "@/lib/server/state";

/** Download the PDF report, generated from what's stored in the database. */
export const GET = route(async (req: Request) => {
  await requireAdmin(req);
  const data = await loadPartyData();
  const bytes = await buildReportPdf(data);
  const body = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
  const stamp = new Date().toISOString().slice(0, 10);
  return new Response(body, {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="aquavit-tasting-report-${stamp}.pdf"`,
      "Cache-Control": "no-store",
    },
  });
});
