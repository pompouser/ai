import { sql } from "@/lib/db";

export const dynamic = "force-dynamic";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  if (!UUID.test(id)) {
    return Response.json({ error: "文件编号无效。" }, { status: 400 });
  }
  const rows = await sql<{ filename: string; mime: string; file_base64: string }>(
    "select filename, mime, file_base64 from documents where id = $1",
    [id],
  );
  const row = rows[0];
  if (!row) {
    return Response.json({ error: "找不到这个文件。" }, { status: 404 });
  }
  const bytes = Buffer.from(row.file_base64, "base64");
  return new Response(bytes, {
    headers: {
      "content-type": row.mime,
      "content-disposition": `attachment; filename*=UTF-8''${encodeURIComponent(row.filename)}`,
      "cache-control": "no-store",
    },
  });
}

export async function DELETE(_request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  if (!UUID.test(id)) {
    return Response.json({ error: "文件编号无效。" }, { status: 400 });
  }
  const rows = await sql<{ id: string }>("delete from documents where id = $1 returning id", [id]);
  if (!rows[0]) {
    return Response.json({ error: "找不到这个文件。" }, { status: 404 });
  }
  return new Response(null, { status: 204 });
}
