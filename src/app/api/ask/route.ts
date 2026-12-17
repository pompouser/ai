import { answerQuestion, isAnswerMode } from "@/lib/answer";
import { sql } from "@/lib/db";
import { generateDownload } from "@/lib/export-file";
import { MAX_QUESTION_CHARS } from "@/lib/limits";
import type { SourceDoc } from "@/lib/retrieve";

export const dynamic = "force-dynamic";

type AskBody = {
  question?: unknown;
  mode?: unknown;
};

export async function POST(request: Request) {
  let body: AskBody;
  try {
    body = (await request.json()) as AskBody;
  } catch {
    return Response.json({ error: "请求格式无效。" }, { status: 400 });
  }

  const question = typeof body.question === "string" ? body.question.trim() : "";
  const mode = typeof body.mode === "string" ? body.mode : "";
  if (question === "") {
    return Response.json({ error: "请输入问题或要讲解的内容。" }, { status: 400 });
  }
  if (question.length > MAX_QUESTION_CHARS) {
    return Response.json({ error: `问题请控制在 ${MAX_QUESTION_CHARS} 字以内。` }, { status: 400 });
  }
  if (!isAnswerMode(mode)) {
    return Response.json({ error: "请选择文字回答，或生成 Markdown / PDF 文件。" }, { status: 400 });
  }

  const docs = await sql<SourceDoc>("select id, filename, extracted_text from documents order by created_at asc");

  let grounded;
  try {
    grounded = await answerQuestion(question, docs);
  } catch (error) {
    const message = error instanceof Error ? error.message : "回答失败。";
    return Response.json({ error: message }, { status: 502 });
  }

  const id = crypto.randomUUID();
  let downloadName: string | null = null;
  let downloadMime: string | null = null;
  let downloadBase64: string | null = null;

  if (mode !== "text") {
    const file = await generateDownload(mode, question, grounded.text, grounded.sources);
    downloadName = file.filename;
    downloadMime = file.mime;
    downloadBase64 = file.bytes.toString("base64");
  }

  await sql(
    `insert into answers
      (id, question, mode, answer_text, covered, model_used, download_name, download_mime, download_base64)
     values ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
    [
      id,
      question,
      mode,
      grounded.text,
      grounded.covered,
      grounded.modelUsed,
      downloadName,
      downloadMime,
      downloadBase64,
    ],
  );

  return Response.json({
    id,
    question,
    mode,
    answer: grounded.text,
    covered: grounded.covered,
    modelUsed: grounded.modelUsed,
    sources: grounded.sources,
    downloadName,
  });
}
