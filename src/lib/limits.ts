export const MODEL_KEY_ENV = "OPENAI_API_KEY";
export const MAX_FILE_BYTES = 8 * 1024 * 1024;
export const MAX_DOCUMENTS = 40;
export const MAX_EXTRACTED_CHARS = 200_000;
export const MAX_QUESTION_CHARS = 2000;
export const CONTEXT_CHAR_BUDGET = 14_000;

export const SUPPORTED_EXTENSIONS = [".txt", ".text", ".md", ".markdown", ".pdf", ".docx"] as const;

export type SupportedExtension = (typeof SUPPORTED_EXTENSIONS)[number];

export function extensionOf(filename: string): string {
  const lower = filename.trim().toLowerCase();
  const dot = lower.lastIndexOf(".");
  return dot >= 0 ? lower.slice(dot) : "";
}

export function isSupportedExtension(ext: string): ext is SupportedExtension {
  return (SUPPORTED_EXTENSIONS as readonly string[]).includes(ext);
}

export function modelKey(): string {
  return process.env.OPENAI_API_KEY?.trim() ?? "";
}

export function modelName(): string {
  return process.env.OPENAI_MODEL?.trim() || "gpt-4o-mini";
}

export function modelBaseUrl(): string {
  return process.env.OPENAI_BASE_URL?.trim() || "https://api.openai.com/v1";
}
