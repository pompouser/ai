import { sql } from "@/lib/db";

export const dynamic = "force-dynamic";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  if (!UUID.test(id)) {
    return Response.json({ error: "记录编号无效。" }, { status: 400 });
  }
  const rows = await sql<{
    download_name: string | null;
    download_mime: string | null;
    download_base64: string | null;
  }>("select download_name, download_mime, download_base64 from answers where id = $1", [id]);
  const row = rows[0];
  if (!row?.download_base64 || !row.download_name || !row.download_mime) {
    return Response.json({ error: "这条回答没有可下载的文件。" }, { status: 404 });
  }
  const bytes = Buffer.from(row.download_base64, "base64");
  return new Response(bytes, {
    headers: {
      "content-type": row.download_mime,
      "content-disposition": `attachment; filename*=UTF-8''${encodeURIComponent(row.download_name)}`,
      "cache-control": "no-store",
    },
  });
}
