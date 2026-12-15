import { readEdition } from "@/lib/frozen";
import { workbookBytes } from "@/lib/workbook-bytes";
import { DOCUMENT_CATALOG } from "@/lib/docs";

export const dynamic = "force-dynamic";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string; kode: string }> },
) {
  const { id, kode } = await params;
  const loaded = await readEdition(Number(id),kode.replace(/\.xlsx$/i,""),Number(new URL(_request.url).searchParams.get("terbit"))||undefined);
  if (!loaded) {
    return new Response("Proyek tidak ditemukan", { status: 404 });
  }
  const code = kode.replace(/\.xlsx$/i, "");
  const doc = DOCUMENT_CATALOG.find((d) => d.code === code);
  if (!doc) {
    return new Response("Kode dokumen tidak dikenal", { status: 404 });
  }
  const buffer = await workbookBytes(loaded.bundle,loaded.result,code);
  const safeName = `${loaded.bundle.project.code}-${code}`
    .replace(/[^A-Za-z0-9._-]+/g, "-")
    .replace(/-+/g, "-");
  return new Response(new Uint8Array(buffer), {
    status: 200,
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="${safeName}.xlsx"`,
      "Cache-Control": "no-store",
    },
  });
}
