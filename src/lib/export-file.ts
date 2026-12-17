import { readFile } from "node:fs/promises";
import path from "node:path";
import PDFDocument from "pdfkit";
import type { AnswerMode } from "./answer";

export type GeneratedFile = {
  filename: string;
  mime: string;
  bytes: Buffer;
};

function stamp(): string {
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${now.getUTCFullYear()}${pad(now.getUTCMonth() + 1)}${pad(now.getUTCDate())}-${pad(now.getUTCHours())}${pad(now.getUTCMinutes())}`;
}

export function buildMarkdown(question: string, answer: string, sources: string[]): string {
  const sourceLine = sources.length > 0 ? sources.map((name) => `- ${name}`).join("\n") : "- （无）";
  return [
    "# 知识库讲解",
    "",
    "## 问题",
    "",
    question,
    "",
    "## 依据文件",
    "",
    sourceLine,
    "",
    "## 回答",
    "",
    answer,
    "",
  ].join("\n");
}

async function buildPdf(markdownBody: string): Promise<Buffer> {
  const fontPath = path.join(process.cwd(), "fonts", "NotoSansSC-Regular.otf");
  await readFile(fontPath);
  return await new Promise((resolve, reject) => {
    const doc = new PDFDocument({ margin: 56, size: "A4" });
    const chunks: Buffer[] = [];
    doc.on("data", (chunk: Buffer) => chunks.push(chunk));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);
    doc.registerFont("noto", fontPath);
    doc.font("noto").fontSize(12).text(markdownBody, { align: "left", lineGap: 4 });
    doc.end();
  });
}

export async function generateDownload(
  mode: Exclude<AnswerMode, "text">,
  question: string,
  answer: string,
  sources: string[],
): Promise<GeneratedFile> {
  const markdown = buildMarkdown(question, answer, sources);
  switch (mode) {
    case "markdown":
      return {
        filename: `知识库讲解-${stamp()}.md`,
        mime: "text/markdown; charset=utf-8",
        bytes: Buffer.from(markdown, "utf8"),
      };
    case "pdf":
      return {
        filename: `知识库讲解-${stamp()}.pdf`,
        mime: "application/pdf",
        bytes: await buildPdf(markdown),
      };
    default: {
      const exhaustive: never = mode;
      throw new Error(`未处理的导出方式：${exhaustive}`);
    }
  }
}
