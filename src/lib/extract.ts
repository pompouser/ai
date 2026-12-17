import mammoth from "mammoth";
import { extractText, getDocumentProxy } from "unpdf";
import {
  MAX_EXTRACTED_CHARS,
  extensionOf,
  isSupportedExtension,
  type SupportedExtension,
} from "./limits";

export class ExtractError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ExtractError";
  }
}

function clip(text: string): string {
  const normalized = text.replace(/\u0000/g, "").replace(/\r\n/g, "\n").trim();
  if (normalized.length <= MAX_EXTRACTED_CHARS) return normalized;
  return `${normalized.slice(0, MAX_EXTRACTED_CHARS)}\n\n[原文过长，已截取前 ${MAX_EXTRACTED_CHARS} 个字符]`;
}

function decodeText(bytes: Buffer): string {
  const utf8 = bytes.toString("utf8");
  if (!utf8.includes("\uFFFD")) return utf8;
  return bytes.toString("utf8");
}

async function extractPdf(bytes: Buffer): Promise<string> {
  const pdf = await getDocumentProxy(new Uint8Array(bytes));
  const result = await extractText(pdf, { mergePages: true });
  return Array.isArray(result.text) ? result.text.join("\n\n") : result.text;
}

async function extractDocx(bytes: Buffer): Promise<string> {
  const result = await mammoth.extractRawText({ buffer: bytes });
  return result.value;
}

export async function extractDocumentText(filename: string, bytes: Buffer): Promise<string> {
  const ext = extensionOf(filename);
  if (!isSupportedExtension(ext)) {
    throw new ExtractError("不支持的文件类型。当前支持：纯文本（.txt）、Markdown（.md）、PDF（.pdf）、Word（.docx）。");
  }
  let text = "";
  switch (ext) {
    case ".txt":
    case ".text":
    case ".md":
    case ".markdown":
      text = decodeText(bytes);
      break;
    case ".pdf":
      text = await extractPdf(bytes);
      break;
    case ".docx":
      text = await extractDocx(bytes);
      break;
    default: {
      const exhaustive: never = ext;
      throw new ExtractError(`未处理的类型：${exhaustive}`);
    }
  }
  const clipped = clip(text);
  if (clipped === "") {
    throw new ExtractError("没有从文件中读出文字。扫描件或纯图片 PDF 目前无法识别。");
  }
  return clipped;
}

export function mimeFor(ext: SupportedExtension): string {
  switch (ext) {
    case ".txt":
    case ".text":
      return "text/plain; charset=utf-8";
    case ".md":
    case ".markdown":
      return "text/markdown; charset=utf-8";
    case ".pdf":
      return "application/pdf";
    case ".docx":
      return "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
    default: {
      const exhaustive: never = ext;
      return exhaustive;
    }
  }
}
