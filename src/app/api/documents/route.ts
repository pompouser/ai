import { sql } from "@/lib/db";
import { ExtractError, extractDocumentText, mimeFor } from "@/lib/extract";
import {
  MAX_DOCUMENTS,
  MAX_FILE_BYTES,
  extensionOf,
  isSupportedExtension,
} from "@/lib/limits";

export const dynamic = "force-dynamic";

type DocumentRow = {
  id: string;
  filename: string;
  mime: string;
  byte_size: number;
  created_at: string;
  char_count: number;
};

export async function GET() {
  const rows = await sql<DocumentRow>(
    `select id, filename, mime, byte_size, created_at, char_length(extracted_text) as char_count
     from documents
     order by created_at desc`,
  );
  return Response.json({ documents: rows }, { headers: { "cache-control": "no-store" } });
}

export async function POST(request: Request) {
  const form = await request.formData();
  const file = form.get("file");
  if (!(file instanceof File)) {
    return Response.json({ error: "请选择要上传的文件。" }, { status: 400 });
  }
  if (file.size <= 0) {
    return Response.json({ error: "文件是空的。" }, { status: 400 });
  }
  if (file.size > MAX_FILE_BYTES) {
    return Response.json({ error: "文件超过 8 MB，请换一个更小的文件。" }, { status: 400 });
  }

  const filename = file.name.trim() || "未命名文件";
  const ext = extensionOf(filename);
  if (!isSupportedExtension(ext)) {
    return Response.json(
      { error: "不支持的文件类型。当前支持：.txt、.md、.pdf、.docx。" },
      { status: 400 },
    );
  }

  const countRows = await sql<{ count: string }>("select count(*)::text as count from documents");
  if (Number(countRows[0]?.count ?? "0") >= MAX_DOCUMENTS) {
    return Response.json({ error: `知识库最多保存 ${MAX_DOCUMENTS} 个文件，请先删除一些。` }, { status: 400 });
  }

  const bytes = Buffer.from(await file.arrayBuffer());
  let extracted: string;
  try {
    extracted = await extractDocumentText(filename, bytes);
  } catch (error) {
    const message = error instanceof ExtractError ? error.message : "读取文件失败。";
    return Response.json({ error: message }, { status: 400 });
  }

  const id = crypto.randomUUID();
  await sql("delete from documents where filename = $1", [filename]);
  await sql(
    `insert into documents (id, filename, mime, byte_size, extracted_text, file_base64)
     values ($1, $2, $3, $4, $5, $6)`,
    [id, filename, mimeFor(ext), bytes.length, extracted, bytes.toString("base64")],
  );

  return Response.json(
    {
      document: {
        id,
        filename,
        mime: mimeFor(ext),
        byte_size: bytes.length,
        char_count: extracted.length,
      },
    },
    { status: 201 },
  );
}
